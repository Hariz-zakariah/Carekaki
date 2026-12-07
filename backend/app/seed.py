"""Synthetic demo family: Daniel (caregiver, English) and Grandma (Malay). Not real people."""
import os
from datetime import timedelta

from sqlmodel import Session, select

from .models import Appointment, Caregiver, Family, HealthNote, Medication, Senior
from .services.clock import now
from .services.scheduler import generate_reminders


def seed_if_empty(session: Session) -> None:
    if session.exec(select(Family)).first():
        return
    family = Family(name="Aminah family (synthetic)")
    session.add(family)
    session.commit()
    session.refresh(family)

    chat_id = os.getenv("DEMO_SENIOR_CHAT_ID")
    session.add(Senior(
        family_id=family.id, name="Siti Aminah", display_name="Grandma", address_as="Nenek",
        preferred_language="ms", telegram_chat_id=int(chat_id) if chat_id else None,
        age=81, citizenship="SC", adl_help_count=3, household_income_per_person=1200,
        lives_with_caregiver=True,
    ))
    session.add(Caregiver(family_id=family.id, name="Daniel"))

    for name, strength, freq, times, food in [
        ("Amlodipine", "5mg", "OM", "08:00", "after food"),
        ("Metformin", "500mg", "BD", "08:00,20:00", "with meals"),
        ("Atorvastatin", "20mg", "ON", "21:00", ""),
        ("Aspirin", "100mg", "OM", "08:00", "after food"),
    ]:
        session.add(Medication(family_id=family.id, name=name, strength=strength, dose_text="1 tab",
                               frequency=freq, times=times, food=food,
                               source_quote="Seeded from sample-data/prescription.png"))

    for kind, text in [("condition", "High blood pressure"), ("condition", "Type 2 diabetes"),
                       ("allergy", "Penicillin")]:
        session.add(HealthNote(family_id=family.id, kind=kind, text=text, source_quote="Seed data"))

    # Tuesday 10:00 next week: clashes with Daniel's work hours, so the Homage escort offer shows.
    today = now().replace(second=0)
    days_to_tue = (1 - today.weekday()) % 7 or 7
    review = (today + timedelta(days=days_to_tue)).replace(hour=10, minute=0)
    session.add(Appointment(family_id=family.id, title="Polyclinic diabetes review",
                            starts_at=review, ends_at=review + timedelta(hours=1),
                            location="Fictional Polyclinic (demo)"))
    session.commit()
    generate_reminders(session, family.id)
