"""Medical records: turn AI output into an editable draft, and apply a confirmed draft."""
from __future__ import annotations

import re
from datetime import datetime, timedelta
from pathlib import Path

from sqlmodel import Session, select

from ..models import Appointment, HealthNote, MedicalDocument, Medication
from ..schemas import ConfirmRequest, Draft, DraftMedicine, Extraction
from .clock import now
from .frequency import suggest_times
from .med_names import tidy_name, tidy_strength
from .scheduler import cancel_future_reminders, generate_reminders


def _norm(name: str) -> str:
    return re.sub(r"[^a-z]", "", (name or "").lower().split(" ")[0])


def current_medicines(session: Session, family_id: int) -> list[Medication]:
    return session.exec(
        select(Medication).where(Medication.family_id == family_id, Medication.status == "confirmed")
    ).all()


def build_draft(extraction: Extraction, current: list[Medication]) -> Draft:
    """Add suggested times (fixed table) and double-check NEW/CHANGED/SAME in code."""
    by_name = {_norm(m.name): m for m in current}
    meds: list[DraftMedicine] = []
    for item in extraction.medicines:
        med = DraftMedicine(**item.model_dump())
        med.name, med.strength = tidy_name(med.name), tidy_strength(med.strength)  # source_quote keeps the original
        existing = by_name.get(_norm(med.name))
        if med.change_type != "STOPPED":
            if not existing:
                med.change_type = "NEW"
            elif (_clean(existing.strength), _clean(existing.frequency)) != (_clean(med.strength), _clean(med.frequency)):
                med.change_type = "CHANGED"
            elif med.change_type == "NEW":
                med.change_type = "SAME"
        if med.change_type == "STOPPED":
            med.times = []
        elif existing and med.change_type == "SAME":
            med.times = existing.time_list()
        else:
            med.times = suggest_times(med.frequency)
        med.needs_times = med.change_type != "STOPPED" and not med.times
        meds.append(med)
    return Draft(**extraction.model_dump(exclude={"medicines"}), medicines=meds)


def _clean(value: str) -> str:
    return re.sub(r"\s+", "", (value or "").lower())


def apply_confirmed(session: Session, doc: MedicalDocument, body: ConfirmRequest) -> dict:
    family_id = doc.family_id
    by_name = {_norm(m.name): m for m in current_medicines(session, family_id)}
    changes = {"added": [], "changed": [], "stopped": [], "kept": [], "notes": 0, "appointment": None}

    for item in body.medicines:
        existing = by_name.get(_norm(item.name))
        if item.change_type == "STOPPED":
            if existing:
                _stop(session, existing)
                changes["stopped"].append(existing.name)
            continue
        if item.change_type == "SAME" and existing:
            changes["kept"].append(existing.name)
            continue
        if existing:
            _stop(session, existing)
        session.add(Medication(
            family_id=family_id, document_id=doc.id, name=item.name, strength=item.strength,
            dose_text=item.dose_text, frequency=item.frequency, times=",".join(item.times),
            food=item.food, change_type=item.change_type, source_quote=item.source_quote,
        ))
        changes["changed" if existing else "added"].append(item.name)

    for point in body.key_points:
        duplicate = session.exec(
            select(HealthNote).where(HealthNote.family_id == family_id, HealthNote.text == point.text)
        ).first()
        if not duplicate:
            session.add(HealthNote(family_id=family_id, kind=point.kind, text=point.text,
                                   source_quote=point.source_quote, document_id=doc.id))
            changes["notes"] += 1

    if body.next_appointment:
        starts = datetime.fromisoformat(body.next_appointment)
        session.add(Appointment(family_id=family_id, title=body.next_appointment_title, starts_at=starts,
                                ends_at=starts + timedelta(hours=1), source_document_id=doc.id))
        changes["appointment"] = starts.isoformat(timespec="minutes")

    doc.status = "confirmed"
    doc.extraction_json = Draft(
        doc_type=doc.doc_type, summary_en=doc.summary_en, medicines=body.medicines,
        key_points=body.key_points, next_appointment=body.next_appointment,
    ).model_dump_json()
    _delete_file(doc)  # privacy: keep only what the caregiver confirmed
    session.add(doc)
    session.commit()
    changes["reminders_created"] = generate_reminders(session, family_id)
    return changes


def _stop(session: Session, med: Medication) -> None:
    med.status = "stopped"
    med.updated_at = now()
    session.add(med)
    cancel_future_reminders(session, med.id)


def _delete_file(doc: MedicalDocument) -> None:
    if doc.file_path:
        Path(doc.file_path).unlink(missing_ok=True)
        doc.file_path = None
