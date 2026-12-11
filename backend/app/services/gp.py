"""The neighbourhood GP clinic's side of Carekaki.

Seniors book the GP by talking to Ask Carekaki. The booking waits for the clinic: the GP accepts
it, moves it to a free slot, or cancels it, and the senior (in her language) and her caregiver
are told. The clinic sees its day as time slots with a limit per slot (so the waiting room never
overflows), and a short summary of each Carekaki patient who shares with the clinic. After the
visit the GP marks her seen, writes the note and adds papers (MC, memo...). The note goes to the
caregiver in English and to the senior in her own language; the caregiver gets the note and papers
only if she allows it.

MOCK: bookings made by phone or at the counter are not in Carekaki. Made-up patients with a fixed
count per slot stand in for them so the day looks like a real clinic's.
"""
from __future__ import annotations

from datetime import date, datetime, time, timedelta

from sqlmodel import Session, select

from ..models import Appointment, Medication, Message, ReminderEvent, Senior, VisitNote, VisitPaper
from . import ai
from .alerts import raise_alert
from .clock import now
from .family import caregiver_of, senior_of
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


# MOCK: made-up walk-in and phone patients (synthetic names, no real people).
# 30 names: more than a day can hold (9 hours x 3), so nobody appears twice on one day.
_OTHER_NAMES = ["Tan Ah Kow", "Lim Bee Hoon", "Muthu Raman", "Nur Aisyah", "Wong Mei Ling", "Rajesh Kumar",
                "Goh Siew Lan", "Ahmad Faizal", "Chua Kim Seng", "Priya Devi", "Ong Lay Hoon", "Hassan Ismail",
                "Lee Choon Huat", "Fatimah Yusof", "Kamala Devi", "Ng Ah Lian", "Teo Boon Keng", "Zainab Rahman",
                "Koh Siew Hua", "Ravi Shankar", "Yeo Kim Lian", "Siti Rohani", "Low Teck Seng", "Mariam Abdullah",
                "Seah Ah Moi", "Ganesan Pillai", "Ho Bee Leng", "Ismail Hamid", "Chong Ah Huat", "Lakshmi Nair"]
_OTHER_REASONS = ["Cough and fever", "Blood pressure review", "Follow-up", "Skin rash", "Back pain",
                  "Diabetes review", "Flu jab", "Sore throat"]


def other_patients(slot: datetime) -> list[dict]:
    """MOCK: the phone and counter bookings for this hour, as made-up patients."""
    # Names run on through the day, so the same person never shows twice in one day,
    # and each name always has the same age.
    seed = slot.toordinal() * 7 + slot.hour * 11
    before = sum(other_bookings(slot.replace(hour=h)) for h in range(slot.hour))
    patients = []
    for i in range(other_bookings(slot)):
        n = (slot.toordinal() * 7 + before + i) % len(_OTHER_NAMES)
        patients.append({"name": _OTHER_NAMES[n], "age": 45 + (n * 13) % 40,
                         "reason": _OTHER_REASONS[(seed + i * 3) % len(_OTHER_REASONS)],
                         "booked_by": "phone" if (seed + i) % 2 else "counter"})
    return patients


def _carekaki_bookings(session: Session, day: date) -> list[Appointment]:
    """Carekaki bookings at this clinic that still hold a place (not cancelled)."""
    start = datetime.combine(day, time(0, 0))
    rows = session.exec(select(Appointment).where(Appointment.starts_at >= start,
                                                  Appointment.starts_at < start + timedelta(days=1))).all()
    return [a for a in rows if is_gp(a.location) and a.clinic_status != "cancelled"]


def is_full(session: Session, starts: datetime, ignore: int | None = None) -> bool:
    slot = starts.replace(minute=0, second=0, microsecond=0)
    booked = sum(1 for a in _carekaki_bookings(session, slot.date())
                 if a.starts_at.hour == slot.hour and a.id != ignore)
    return booked + other_bookings(slot) >= CAPACITY


def free_slots(session: Session, appointment: Appointment, count: int = 6) -> list[datetime]:
    """The next open hours with a free place, after her current time (for "move to the next slot")."""
    found, slot = [], appointment.starts_at.replace(minute=0, second=0, microsecond=0)
    for _ in range(24 * 14):
        slot += timedelta(hours=1)
        if is_open(slot) and slot > now() and not is_full(session, slot, ignore=appointment.id):
            found.append(slot)
            if len(found) == count:
                break
    return found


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
                    "status": status_of(a),
                    "seen": a.id in noted,
                })
            others = other_patients(slot)
            booked = len(patients) + len(others)
            slots.append({"at": slot, "patients": patients, "others": others,
                          "booked": booked, "capacity": CAPACITY, "full": booked >= CAPACITY})
    return {"clinic": CLINIC, "doctor": DOCTOR, "date": day.isoformat(), "open": bool(hours), "slots": slots,
            "carekaki_patients": len(bookings),
            "requests": sum(1 for a in bookings if status_of(a) == "requested")}


def status_of(appointment: Appointment) -> str:
    """Older GP bookings (made before the clinic could answer) count as accepted."""
    return appointment.clinic_status or "accepted"


def papers_to_caregiver(senior: Senior | None) -> bool:
    return bool(senior) and senior.share_papers_with_caregiver is not False


def _shares(senior: Senior | None) -> bool:
    return bool(senior) and senior.share_with_gp is not False


def patient_summary(session: Session, appointment: Appointment) -> dict:
    """One screen the GP reads before she walks in. Only what Carekaki knows from home."""
    senior = senior_of(session, appointment.family_id)
    caregiver = caregiver_of(session, appointment.family_id)
    papers = session.exec(select(VisitPaper).where(VisitPaper.appointment_id == appointment.id)
                          .order_by(VisitPaper.created_at)).all()
    note = session.exec(select(VisitNote).where(VisitNote.appointment_id == appointment.id)).first()
    base = {"appointment_id": appointment.id, "at": appointment.starts_at, "reason": appointment.title,
            "name": senior.name if senior else "Patient", "age": senior.age if senior else None,
            "language": LANG_NAMES.get(senior.preferred_language, senior.preferred_language) if senior else "",
            "shared": _shares(senior), "status": status_of(appointment), "message": appointment.clinic_message,
            "caregiver": caregiver.name if caregiver else None,
            "papers_to_caregiver": bool(caregiver) and papers_to_caregiver(senior),
            "papers": [_paper_out(p) for p in papers],
            "note": {"text": note.text, "at": note.created_at} if note else None}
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


def unsent_papers(session: Session, appointment: Appointment) -> list[VisitPaper]:
    return list(session.exec(select(VisitPaper).where(VisitPaper.appointment_id == appointment.id,
                                                      VisitPaper.sent_at.is_(None))).all())


def _paper_out(paper: VisitPaper) -> dict:
    return {"id": paper.id, "kind": paper.kind, "filename": paper.filename, "mime_type": paper.mime_type,
            "sent": paper.sent_at is not None, "to_caregiver": paper.to_caregiver,
            "url": f"/visit-papers/{paper.id}/file"}


def tell_family(session: Session, appointment: Appointment, english: str, kind: str = "clinic_booking",
                caregiver_text: str | None = None, to_caregiver: bool = True) -> None:
    """Tell her in her own language (Telegram voice note) and her caregiver in English. Caller commits."""
    senior = senior_of(session, appointment.family_id)
    if to_caregiver:
        raise_alert(session, appointment.family_id, kind, caregiver_text or english, link="/appointments")
    if senior:
        lang = senior.preferred_language
        try:
            spoken = english if lang == "en" else ai.translate(english, lang)
        except ai.AIError:
            spoken = english  # better in English than not at all; her caregiver has it too
        audio = queue_for_senior(session, appointment.family_id, spoken, lang)
        session.add(Message(family_id=appointment.family_id, direction="to_senior", original_text=spoken,
                            translated_text=english, language=lang, audio_path=audio))


def _when(at: datetime) -> str:
    return at.strftime("%a %d %b, %I:%M %p").replace(" 0", " ")


def accept(session: Session, appointment: Appointment) -> Appointment:
    appointment.clinic_status, appointment.clinic_message = "accepted", None
    session.add(appointment)
    tell_family(session, appointment, f"{CLINIC} accepted your visit on {_when(appointment.starts_at)}.",
                caregiver_text=f"{CLINIC} accepted {_who(session, appointment)}'s visit on {_when(appointment.starts_at)}.")
    session.commit()
    session.refresh(appointment)
    return appointment


def move(session: Session, appointment: Appointment, starts: datetime, message: str = "") -> Appointment:
    length = appointment.ends_at - appointment.starts_at
    appointment.starts_at, appointment.ends_at = starts, starts + length
    appointment.clinic_status, appointment.clinic_message = "moved", message or None
    session.add(appointment)
    why = f" {message}" if message else ""
    tell_family(session, appointment, f"{CLINIC} moved your visit to {_when(starts)}.{why}",
                caregiver_text=f"{CLINIC} moved {_who(session, appointment)}'s visit to {_when(starts)}.{why}")
    session.commit()
    session.refresh(appointment)
    return appointment


def cancel(session: Session, appointment: Appointment, reason: str) -> Appointment:
    appointment.clinic_status, appointment.clinic_message = "cancelled", reason
    session.add(appointment)
    tell_family(session, appointment, f"{CLINIC} cancelled your visit on {_when(appointment.starts_at)}: {reason}",
                caregiver_text=f"{CLINIC} cancelled {_who(session, appointment)}'s visit on "
                               f"{_when(appointment.starts_at)}: {reason}")
    session.commit()
    session.refresh(appointment)
    return appointment


def mark_seen(session: Session, appointment: Appointment) -> Appointment:
    appointment.clinic_status = "seen"
    session.add(appointment)
    session.commit()
    session.refresh(appointment)
    return appointment


def _who(session: Session, appointment: Appointment) -> str:
    senior = senior_of(session, appointment.family_id)
    return senior.display_name if senior else "your family member"


def write_note(session: Session, appointment: Appointment, text: str) -> tuple[VisitNote, list[str]]:
    """Save the note and send the papers not sent yet. The senior gets the note in her language and
    her papers. Her caregiver gets them (note in English) only if she allows it.
    Returns the note and who it went to."""
    senior = senior_of(session, appointment.family_id)
    caregiver = caregiver_of(session, appointment.family_id)
    to_caregiver = bool(caregiver) and papers_to_caregiver(senior)
    papers = unsent_papers(session, appointment)
    for paper in papers:
        paper.sent_at, paper.to_caregiver = now(), to_caregiver
        session.add(paper)
    note = VisitNote(family_id=appointment.family_id, appointment_id=appointment.id,
                     clinic=CLINIC, doctor=DOCTOR, text=text)
    session.add(note)
    if appointment.clinic_status != "seen":
        appointment.clinic_status = "seen"
        session.add(appointment)

    kinds = ", ".join(p.kind for p in papers)
    for_her = f" Papers: {kinds}. Open Carekaki to see them." if papers else ""
    for_family = f" Papers: {kinds} (in Carekaki, Appointments)." if papers else ""
    tell_family(session, appointment, f"{DOCTOR}, {CLINIC}: {text}{for_her}", kind="visit_note",
                caregiver_text=f"{DOCTOR} saw {_who(session, appointment)} at {CLINIC}: {text}{for_family}",
                to_caregiver=to_caregiver)
    session.commit()
    session.refresh(note)
    sent_to = ["patient"] + (["caregiver"] if to_caregiver else [])
    return note, sent_to
