"""Medicine reminders: create them, send them when due, and flag missed ones."""
from __future__ import annotations

import logging
from datetime import datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from sqlmodel import Session, select

from ..db import get_engine
from ..models import Alert, Medication, Message, OutboxMessage, ReminderEvent
from . import speech
from .clock import now
from .family import caregiver_of, senior_of
from .i18n import phrase

log = logging.getLogger("carekaki.scheduler")
MISSED_AFTER = timedelta(minutes=60)
_scheduler: BackgroundScheduler | None = None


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
                if at < start - MISSED_AFTER:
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


def send_reminder(session: Session, event: ReminderEvent) -> ReminderEvent:
    med = session.get(Medication, event.medication_id)
    senior = senior_of(session, event.family_id)
    lang = senior.preferred_language if senior else "en"
    dose = " ".join(x for x in [med.strength, med.dose_text, med.food] if x)
    text = phrase("reminder", lang, who=senior.address_as if senior else "", med=med.name, dose=dose)
    audio = queue_for_senior(session, event.family_id, text, lang, demo_key="reminder")
    session.add(Message(family_id=event.family_id, direction="to_senior", original_text=text,
                        translated_text=f"Reminder: {med.name} {dose}", language=lang, audio_path=audio))
    event.status = "sent"
    event.sent_at = now()
    session.add(event)
    session.commit()
    session.refresh(event)
    return event


def send_due(session: Session) -> None:
    due = session.exec(
        select(ReminderEvent).where(ReminderEvent.status == "scheduled", ReminderEvent.scheduled_at <= now())
    ).all()
    for event in due:
        send_reminder(session, event)


def mark_missed(session: Session) -> None:
    stale = session.exec(
        select(ReminderEvent).where(ReminderEvent.status == "sent", ReminderEvent.sent_at <= now() - MISSED_AFTER)
    ).all()
    for event in stale:
        med = session.get(Medication, event.medication_id)
        senior = senior_of(session, event.family_id)
        event.status = "missed"
        session.add(event)
        session.add(Alert(family_id=event.family_id, kind="missed_dose",
                          text=f"{senior.display_name} has not confirmed {med.name} "
                               f"({event.scheduled_at:%H:%M}). Maybe give her a call?"))
    session.commit()


def tick() -> None:
    with Session(get_engine()) as session:
        send_due(session)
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
