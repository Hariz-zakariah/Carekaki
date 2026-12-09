"""Synthetic demo data, two profiles (not real people):
- Grandma (Siti Aminah, 81, Malay), cared for by her grandson Daniel
- Daniel Tan (34, English): his own health data, for "Viewing: Me" on Daniel's phone
"""
import os
from datetime import timedelta

from sqlmodel import Session, select

from .models import Appointment, Caregiver, Family, HealthNote, Medication, Senior
from .services.family import PROFILES
from .services.clock import now
from .services.scheduler import generate_reminders


def seed_if_empty(session: Session) -> None:
    """Create each demo profile that doesn't exist yet."""
    names = {f.name for f in session.exec(select(Family)).all()}
    if PROFILES["grandma"] not in names:
        _seed_grandma(session)
    if PROFILES["daniel"] not in names:
        _seed_daniel(session)


def _seed_daniel(session: Session) -> None:
    family = Family(name=PROFILES["daniel"])
    session.add(family)
    session.commit()
    session.refresh(family)
    session.add(Senior(
        family_id=family.id, name="Daniel Tan", display_name="Daniel", address_as="Daniel",
        preferred_language="en", age=34, citizenship="SC", adl_help_count=0,
        household_income_per_person=3500, lives_with_caregiver=False,
    ))
    session.add(Caregiver(family_id=family.id, name="Mei"))
    for name, strength, freq, times, food in [
        ("Cetirizine", "10mg", "ON", "21:00", ""),
        ("Vitamin D3", "1000 IU", "OM", "08:00", "after food"),
    ]:
        session.add(Medication(family_id=family.id, name=name, strength=strength, dose_text="1 tab",
                               frequency=freq, times=times, food=food, source_quote="Seed data"))
    for kind, text in [("condition", "Mild asthma"), ("condition", "Hay fever")]:
        session.add(HealthNote(family_id=family.id, kind=kind, text=text, source_quote="Seed data"))
    screening = (now().replace(second=0) + timedelta(days=9)).replace(hour=9, minute=0)
    session.add(Appointment(family_id=family.id, title="Health screening", starts_at=screening,
                            ends_at=screening + timedelta(hours=1), location="Tampines Polyclinic"))
    session.commit()
    generate_reminders(session, family.id)


def _seed_grandma(session: Session) -> None:
    family = Family(name=PROFILES["grandma"])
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
