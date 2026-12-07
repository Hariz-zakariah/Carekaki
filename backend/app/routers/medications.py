from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from ..db import get_session
from ..models import HealthNote, Medication
from ..services.family import current_family

router = APIRouter(tags=["medications"])


@router.get("/medications")
def list_medications(session: Session = Depends(get_session)):
    family = current_family(session)
    return session.exec(select(Medication).where(Medication.family_id == family.id)
                        .order_by(Medication.status, Medication.name)).all()


@router.get("/health-summary")
def health_summary(session: Session = Depends(get_session)):
    family = current_family(session)
    meds = session.exec(select(Medication).where(Medication.family_id == family.id)).all()
    notes = session.exec(select(HealthNote).where(HealthNote.family_id == family.id)).all()
    grouped: dict[str, list] = {}
    for note in notes:
        grouped.setdefault(note.kind, []).append(note)
    return {
        "current_medicines": [m for m in meds if m.status == "confirmed"],
        "stopped_medicines": sorted([m for m in meds if m.status == "stopped"],
                                    key=lambda m: m.updated_at, reverse=True)[:10],
        "allergies": grouped.get("allergy", []),
        "conditions": grouped.get("condition", []),
        "warnings": grouped.get("warning", []),
        "tests": grouped.get("test", []),
        "other": grouped.get("other", []),
    }
