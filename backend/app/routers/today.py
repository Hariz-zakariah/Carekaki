from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..db import get_session
from ..models import Alert, Appointment, MedicalDocument, Medication, Message, ReminderEvent
from ..services.clock import now
from ..services.family import caregiver_of, current_family, senior_of

router = APIRouter(tags=["today"])


def reminders_for_today(session: Session, family_id: int) -> list[dict]:
    start = now().replace(hour=0, minute=0, second=0)
    end = start.replace(hour=23, minute=59, second=59)
    events = session.exec(
        select(ReminderEvent).where(ReminderEvent.family_id == family_id,
                                    ReminderEvent.scheduled_at >= start, ReminderEvent.scheduled_at <= end,
                                    ReminderEvent.status != "cancelled")
        .order_by(ReminderEvent.scheduled_at)
    ).all()
    out = []
    for e in events:
        med = session.get(Medication, e.medication_id)
        out.append({**e.model_dump(), "medication": med.name, "strength": med.strength,
                    "dose_text": med.dose_text, "food": med.food})
    return out


@router.get("/today")
def today(session: Session = Depends(get_session)):
    family = current_family(session)
    alerts = session.exec(select(Alert).where(Alert.family_id == family.id, Alert.read == False)  # noqa: E712
                          .order_by(Alert.created_at.desc())).all()
    next_appt = session.exec(select(Appointment).where(Appointment.family_id == family.id,
                                                       Appointment.starts_at >= now())
                             .order_by(Appointment.starts_at)).first()
    drafts = session.exec(select(MedicalDocument).where(MedicalDocument.family_id == family.id,
                                                        MedicalDocument.status == "draft")).all()
    messages = session.exec(select(Message).where(Message.family_id == family.id)
                            .order_by(Message.created_at.desc()).limit(3)).all()
    return {
        "date": now().date().isoformat(),
        "senior": senior_of(session, family.id),
        "caregiver": caregiver_of(session, family.id),
        "reminders": reminders_for_today(session, family.id),
        "alerts": alerts,
        "next_appointment": next_appt,
        "drafts_to_review": [{"id": d.id, "doc_type": d.doc_type, "uploaded_by": d.uploaded_by} for d in drafts],
        "latest_messages": messages,
    }


@router.post("/alerts/{alert_id}/read")
def mark_alert_read(alert_id: int, session: Session = Depends(get_session)):
    alert = session.get(Alert, alert_id)
    if not alert:
        raise HTTPException(404, "Alert not found")
    alert.read = True
    session.add(alert)
    session.commit()
    return {"ok": True}
