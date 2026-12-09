"""The neighbourhood GP clinic's side of Carekaki.

Seniors book the GP by talking to Ask Carekaki. The clinic sees its day as time slots with a
limit per slot (so the waiting room never overflows), a short summary of each Carekaki patient
who shares with the clinic, and a box to write the visit note. The note goes to the caregiver
in English and to the senior in her own language.

MOCK: bookings made by phone or at the counter are not in Carekaki. A fixed made-up count per
slot stands in for them so the day looks like a real clinic's.
"""
from __future__ import annotations

from datetime import date, datetime, time, timedelta

from sqlmodel import Session, select

from ..models import Appointment, Medication, Message, ReminderEvent, Senior, VisitNote
from . import ai
from .alerts import raise_alert
from .clock import now
from .family import senior_of
from .i18n import LANG_NAMES
from .scheduler import queue_for_senior

CLINIC = "Kaki Family Clinic"     # synthetic clinic for the demo
DOCTOR = "Dr Lim"
CAPACITY = 4                      # patients per one-hour slot
HOURS = {0: (8, 16), 1: (8, 16), 2: (8, 16), 3: (8, 16), 4: (8, 16), 5: (8, 11)}  # same as the other clinics


def is_gp(location: str) -> bool:
    return CLINIC.split()[0].lower() in (location or "").lower()


def is_open(starts: datetime) -> bool:
    hours = HOURS.get(starts.weekday())
    return bool(hours) and hours[0] <= starts.hour <= hours[1]


def other_bookings(slot: datetime) -> int:
    """MOCK: patients booked by phone or at the counter for this hour (0-3, always the same)."""
    return (slot.toordinal() * 3 + slot.hour * 5) % 4


def _carekaki_bookings(session: Session, day: date) -> list[Appointment]:
    start = datetime.combine(day, time(0, 0))
    rows = session.exec(select(Appointment).where(Appointment.starts_at >= start,
                                                  Appointment.starts_at < start + timedelta(days=1))).all()
    return [a for a in rows if is_gp(a.location)]


def is_full(session: Session, starts: datetime) -> bool:
    slot = starts.replace(minute=0, second=0, microsecond=0)
    booked = sum(1 for a in _carekaki_bookings(session, slot.date()) if a.starts_at.hour == slot.hour)
    return booked + other_bookings(slot) >= CAPACITY


def day_schedule(session: Session, day: date) -> dict:
    hours = HOURS.get(day.weekday())
    bookings = _carekaki_bookings(session, day)
    noted = {n.appointment_id for n in session.exec(select(VisitNote)).all()}
    slots = []
    if hours:
        for hour in range(hours[0], hours[1] + 1):
            slot = datetime.combine(day, time(hour, 0))
            patients = []
            for a in sorted((a for a in bookings if a.starts_at.hour == hour), key=lambda a: a.starts_at):
                senior = senior_of(session, a.family_id)
                patients.append({
                    "appointment_id": a.id,
                    "at": a.starts_at,
                    "name": senior.name if senior else "Patient",
                    "age": senior.age if senior else None,
                    "reason": a.title,
                    "shared": _shares(senior),
                    "seen": a.id in noted,
                })
            others = other_bookings(slot)
            slots.append({"at": slot, "patients": patients, "others": others,
                          "booked": len(patients) + others, "capacity": CAPACITY,
                          "full": len(patients) + others >= CAPACITY})
    return {"clinic": CLINIC, "doctor": DOCTOR, "date": day.isoformat(), "open": bool(hours), "slots": slots,
            "carekaki_patients": len(bookings)}


def _shares(senior: Senior | None) -> bool:
    return bool(senior) and senior.share_with_gp is not False


def patient_summary(session: Session, appointment: Appointment) -> dict:
    """One screen the GP reads before she walks in. Only what Carekaki knows from home."""
    senior = senior_of(session, appointment.family_id)
    base = {"appointment_id": appointment.id, "at": appointment.starts_at, "reason": appointment.title,
            "name": senior.name if senior else "Patient", "age": senior.age if senior else None,
            "language": LANG_NAMES.get(senior.preferred_language, senior.preferred_language) if senior else "",
            "shared": _shares(senior)}
    if not base["shared"]:
        return base

    fam = appointment.family_id
    meds = session.exec(select(Medication).where(Medication.family_id == fam, Medication.status != "stopped")).all()
    since = now() - timedelta(days=7)
    events = session.exec(select(ReminderEvent).where(ReminderEvent.family_id == fam,
                                                      ReminderEvent.scheduled_at >= since,
                                                      ReminderEvent.scheduled_at <= now())).all()
    taken = sum(1 for e in events if e.status == "taken")
    missed = sum(1 for e in events if e.status in ("missed", "not_taken"))
    reported = session.exec(select(Message).where(Message.family_id == fam, Message.direction == "from_senior",
                                                  Message.category.in_(["SYMPTOM", "QUESTION"]),
                                                  Message.created_at >= now() - timedelta(days=14))
                            .order_by(Message.created_at.desc())).all()
    notes = session.exec(select(VisitNote).where(VisitNote.family_id == fam)
                         .order_by(VisitNote.created_at.desc())).all()
    return {
        **base,
        "medicines": [{"name": m.name, "strength": m.strength, "dose": m.dose_text, "times": m.times,
                       "food": m.food, "change": m.change_type} for m in meds],
        "doses_7_days": {"taken": taken, "missed": missed},
        "reported": [{"at": m.created_at, "english": m.translated_text or m.original_text,
                      "original": m.original_text, "kind": m.category} for m in reported[:5]],
        "past_notes": [{"at": n.created_at, "doctor": n.doctor, "text": n.text} for n in notes[:3]],
    }


def write_note(session: Session, appointment: Appointment, text: str) -> VisitNote:
    """Save the note, tell the caregiver in English and the senior in her language."""
    senior = senior_of(session, appointment.family_id)
    note = VisitNote(family_id=appointment.family_id, appointment_id=appointment.id,
                     clinic=CLINIC, doctor=DOCTOR, text=text)
    session.add(note)
    who = senior.display_name if senior else "your family member"
    raise_alert(session, appointment.family_id, "visit_note", f"{DOCTOR} saw {who} at {CLINIC}: {text}",
                link="/appointments")
    if senior:
        lang = senior.preferred_language
        english = f"{DOCTOR}, {CLINIC}: {text}"
        try:
            spoken = english if lang == "en" else ai.translate(english, lang)
        except ai.AIError:
            spoken = english  # better in English than not at all; Daniel has it too
        audio = queue_for_senior(session, appointment.family_id, spoken, lang)
        session.add(Message(family_id=appointment.family_id, direction="to_senior", original_text=spoken,
                            translated_text=english, language=lang, audio_path=audio))
    session.commit()
    session.refresh(note)
    return note
