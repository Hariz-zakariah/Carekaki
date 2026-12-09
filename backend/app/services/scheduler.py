"""Medicine reminders: create them, send them when due, and flag missed ones."""
from __future__ import annotations

import logging
from datetime import datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from sqlmodel import Session, select

from ..config import get_settings
from ..db import get_engine
from ..models import Medication, Message, OutboxMessage, ReminderEvent
from . import speech
from .alerts import raise_alert
from .clock import now
from .family import caregiver_of, senior_of
from .i18n import phrase

log = logging.getLogger("carekaki.scheduler")
MAX_NUDGES = 3   # repeats after the first reminder; then it counts as missed
_scheduler: BackgroundScheduler | None = None


def repeat_every() -> timedelta:
    return timedelta(minutes=get_settings().reminder_repeat_minutes)


def missed_after() -> timedelta:
    """First reminder + MAX_NUDGES repeats: 15-minute repeats -> missed after 60 minutes."""
    return repeat_every() * (MAX_NUDGES + 1)


def generate_reminders(session: Session, family_id: int, days: int = 7) -> int:
    """Create reminder events for every confirmed medicine for the next `days` days."""
    start = now()
    meds = session.exec(
        select(Medication).where(Medication.family_id == family_id, Medication.status == "confirmed")
    ).all()
    created = 0
    for med in meds:
        for day in range(days):
            date = (start + timedelta(days=day)).date()
            if med.end_date and date > med.end_date:
                continue
            for hhmm in med.time_list():
                hour, minute = (int(x) for x in hhmm.split(":"))
                at = datetime(date.year, date.month, date.day, hour, minute)
                if at < start - missed_after():
                    continue
                exists = session.exec(
                    select(ReminderEvent).where(
                        ReminderEvent.medication_id == med.id, ReminderEvent.scheduled_at == at
                    )
                ).first()
                if not exists:
                    session.add(ReminderEvent(family_id=family_id, medication_id=med.id, scheduled_at=at))
                    created += 1
    session.commit()
    return created


def cancel_future_reminders(session: Session, medication_id: int) -> None:
    events = session.exec(
        select(ReminderEvent).where(
            ReminderEvent.medication_id == medication_id, ReminderEvent.status == "scheduled"
        )
    ).all()
    for event in events:
        event.status = "cancelled"
        session.add(event)


def queue_for_senior(session: Session, family_id: int, text: str, lang: str, demo_key: str | None = None):
    """Make the voice note and put it in the outbox for the Telegram bot."""
    senior = senior_of(session, family_id)
    audio = speech.synthesize(text, lang, demo_key=demo_key)
    if senior and senior.telegram_chat_id:
        session.add(OutboxMessage(chat_id=senior.telegram_chat_id, text=text, audio_file=audio))
    return audio


def _by_slot(events: list[ReminderEvent]) -> list[list[ReminderEvent]]:
    """Group reminders that belong to the same family and the same time (e.g. all the 08:00 medicines)."""
    slots: dict[tuple[int, datetime], list[ReminderEvent]] = {}
    for event in events:
        slots.setdefault((event.family_id, event.scheduled_at), []).append(event)
    return list(slots.values())


def slot_of(session: Session, event: ReminderEvent, statuses: list[str]) -> list[ReminderEvent]:
    """Every reminder in the same family + time as `event`, with one of `statuses`."""
    return list(session.exec(
        select(ReminderEvent).where(ReminderEvent.family_id == event.family_id,
                                    ReminderEvent.scheduled_at == event.scheduled_at,
                                    ReminderEvent.status.in_(statuses))
    ).all())


def _meds(session: Session, events: list[ReminderEvent]) -> list[Medication]:
    return [session.get(Medication, e.medication_id) for e in events]


def send_slot(session: Session, events: list[ReminderEvent]) -> None:
    """ONE voice note for every medicine due at the same time."""
    family_id = events[0].family_id
    senior = senior_of(session, family_id)
    lang = senior.preferred_language if senior else "en"
    meds = _meds(session, events)
    lines = [" ".join(x for x in [m.name, m.strength, m.dose_text, m.food] if x) for m in meds]
    text = phrase("reminder_slot", lang, who=senior.address_as if senior else "", meds="; ".join(lines))
    audio = queue_for_senior(session, family_id, text, lang, demo_key="reminder")
    session.add(Message(family_id=family_id, direction="to_senior", original_text=text,
                        translated_text="Reminder: " + "; ".join(lines), language=lang, audio_path=audio))
    sent = now()
    for event in events:
        event.status, event.sent_at, event.last_sent_at = "sent", sent, sent
        session.add(event)
    session.commit()


def send_reminder(session: Session, event: ReminderEvent) -> ReminderEvent:
    """Send this reminder together with every other medicine due at the same time."""
    send_slot(session, slot_of(session, event, ["scheduled"]) or [event])
    session.refresh(event)
    return event


def send_due(session: Session) -> None:
    due = session.exec(
        select(ReminderEvent).where(ReminderEvent.status == "scheduled", ReminderEvent.scheduled_at <= now())
    ).all()
    # Reminders that are already too late (e.g. the backend was off at 08:00) are never sent:
    # Daniel gets one alert instead of Grandma getting a pile of old reminders.
    too_late = now() - missed_after()
    late = [e for e in due if e.scheduled_at < too_late]
    for slot in _by_slot(late):
        _flag_missed(session, slot, "Carekaki was offline, so this reminder was not sent: ")
    for slot in _by_slot([e for e in due if e.scheduled_at >= too_late]):
        send_slot(session, slot)


def send_nudges(session: Session) -> None:
    """Repeat an unanswered reminder every REMINDER_REPEAT_MINUTES, at most MAX_NUDGES times."""
    cutoff = now() - repeat_every()
    waiting = session.exec(
        select(ReminderEvent).where(ReminderEvent.status == "sent", ReminderEvent.nudges < MAX_NUDGES)
    ).all()
    due = [e for e in waiting if (e.last_sent_at or e.sent_at) and (e.last_sent_at or e.sent_at) <= cutoff]
    for slot in _by_slot(due):
        family_id = slot[0].family_id
        senior = senior_of(session, family_id)
        lang = senior.preferred_language if senior else "en"
        names = ", ".join(m.name for m in _meds(session, slot))
        text = phrase("nudge", lang, who=senior.address_as if senior else "", meds=names)
        audio = queue_for_senior(session, family_id, text, lang, demo_key="reminder")
        session.add(Message(family_id=family_id, direction="to_senior", original_text=text,
                            translated_text=f"Reminder again ({slot[0].nudges + 1}/{MAX_NUDGES}): {names}",
                            language=lang, audio_path=audio))
        for event in slot:
            event.nudges += 1
            event.last_sent_at = now()
            session.add(event)
    session.commit()


def _flag_missed(session: Session, slot: list[ReminderEvent], prefix: str = "") -> None:
    """Mark a whole time slot missed and tell the caregiver once (not once per medicine)."""
    senior = senior_of(session, slot[0].family_id)
    who = senior.display_name if senior else "Your family member"
    names = ", ".join(m.name for m in _meds(session, slot))
    for event in slot:
        event.status = "missed"
        session.add(event)
    text = (f"{prefix}{names} ({slot[0].scheduled_at:%H:%M}). Maybe give {who} a call?" if prefix else
            f"{who} has not confirmed {names} ({slot[0].scheduled_at:%H:%M}). Maybe give her a call?")
    raise_alert(session, slot[0].family_id, "missed_dose", text)
    session.commit()


def mark_missed(session: Session) -> None:
    stale = session.exec(
        select(ReminderEvent).where(ReminderEvent.status == "sent", ReminderEvent.sent_at <= now() - missed_after())
    ).all()
    for slot in _by_slot(list(stale)):
        _flag_missed(session, slot)


def tick() -> None:
    with Session(get_engine()) as session:
        send_due(session)
        send_nudges(session)
        mark_missed(session)


def start() -> None:
    global _scheduler
    if _scheduler:
        return
    _scheduler = BackgroundScheduler(timezone="Asia/Singapore")
    _scheduler.add_job(tick, "interval", seconds=60, id="tick", max_instances=1, coalesce=True)
    _scheduler.start()
    log.info("reminder scheduler started")


def stop() -> None:
    global _scheduler
    if _scheduler:
        _scheduler.shutdown(wait=False)
        _scheduler = None


def caregiver_name(session: Session, family_id: int) -> str:
    caregiver = caregiver_of(session, family_id)
    return caregiver.name if caregiver else "your family"
