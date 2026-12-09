"""GP clinic view: the day's bookings, a patient's summary, and the visit note.

No login for the hackathon demo. A real clinic login must come before any launch.
"""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session

from ..db import get_session
from ..models import Appointment
from ..services import gp
from ..services.clock import now

router = APIRouter(prefix="/gp", tags=["gp clinic"])


class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


def _gp_appointment(session: Session, appointment_id: int) -> Appointment:
    appt = session.get(Appointment, appointment_id)
    if not appt or not gp.is_gp(appt.location):
        raise HTTPException(404, "No such booking at this clinic")
    return appt


@router.get("/day")
def day(day: str | None = None, session: Session = Depends(get_session)):
    try:
        which = date.fromisoformat(day) if day else now().date()
    except ValueError as err:
        raise HTTPException(422, "day must look like 2026-12-10") from err
    return gp.day_schedule(session, which)


@router.get("/appointments/{appointment_id}")
def summary(appointment_id: int, session: Session = Depends(get_session)):
    return gp.patient_summary(session, _gp_appointment(session, appointment_id))


@router.post("/appointments/{appointment_id}/note")
def note(appointment_id: int, body: NoteIn, session: Session = Depends(get_session)):
    appt = _gp_appointment(session, appointment_id)
    text = body.text.strip()
    if not text:
        raise HTTPException(422, "Write the note first")
    saved = gp.write_note(session, appt, text)
    return {"id": saved.id, "sent_to": ["caregiver", "patient"]}
