from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..db import get_session
from ..models import Appointment, Medication, ReminderEvent
from ..schemas import AppointmentIn, HomageBookingIn
from ..services import gp, homage_mock
from ..services.clock import now
from ..services.family import caregiver_of, current_family

router = APIRouter(tags=["calendar"])
DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


@router.post("/appointments")
def create_appointment(body: AppointmentIn, session: Session = Depends(get_session)):
    family = current_family(session)
    starts = datetime.fromisoformat(body.starts_at)
    ends = datetime.fromisoformat(body.ends_at) if body.ends_at else starts + timedelta(hours=1)
    appt = Appointment(family_id=family.id, title=body.title, starts_at=starts, ends_at=ends,
                       location=body.location, kind=body.kind,
                       clinic_status="requested" if gp.is_gp(body.location) else None)  # her GP answers first
    session.add(appt)
    session.commit()
    session.refresh(appt)
    return appt


@router.get("/calendar")
def calendar(start: Optional[str] = None, days: int = 14, session: Session = Depends(get_session)):
    family = current_family(session)
    begin = datetime.fromisoformat(start) if start else now().replace(hour=0, minute=0, second=0)
    end = begin + timedelta(days=days)
    appts = session.exec(select(Appointment).where(Appointment.family_id == family.id,
                                                   Appointment.starts_at >= begin, Appointment.starts_at < end)
                         .order_by(Appointment.starts_at)).all()
    events = session.exec(select(ReminderEvent).where(ReminderEvent.family_id == family.id,
                                                      ReminderEvent.scheduled_at >= begin,
                                                      ReminderEvent.scheduled_at < end,
                                                      ReminderEvent.status != "cancelled")
                          .order_by(ReminderEvent.scheduled_at)).all()
    meds = {m.id: m for m in session.exec(select(Medication).where(Medication.family_id == family.id)).all()}
    items = [{"type": "appointment", "at": a.starts_at, "title": a.title, "id": a.id,
              "location": a.location, "escort_booked": a.escort_booked} for a in appts]
    items += [{"type": "medicine", "at": e.scheduled_at, "title": f"{meds[e.medication_id].name} {meds[e.medication_id].strength}",
               "id": e.id, "status": e.status} for e in events]
    return sorted(items, key=lambda i: i["at"])


def _clashes(appt: Appointment, work_start: str, work_end: str, work_days: str) -> bool:
    if DAY_NAMES[appt.starts_at.weekday()] not in work_days.split(","):
        return False
    ws = appt.starts_at.replace(hour=int(work_start[:2]), minute=int(work_start[3:]))
    we = appt.starts_at.replace(hour=int(work_end[:2]), minute=int(work_end[3:]))
    return appt.starts_at < we and appt.ends_at > ws


@router.get("/calendar/clashes")
def clashes(session: Session = Depends(get_session)):
    family = current_family(session)
    caregiver = caregiver_of(session, family.id)
    upcoming = session.exec(select(Appointment).where(Appointment.family_id == family.id,
                                                      Appointment.starts_at >= now())).all()
    return [
        {"appointment": a, "reason": f"Overlaps {caregiver.name}'s work hours ({caregiver.work_start}-{caregiver.work_end})",
         "offer": "Book a Homage escort"}
        for a in upcoming if not a.escort_booked and _clashes(a, caregiver.work_start, caregiver.work_end, caregiver.work_days)
    ]


@router.post("/homage/book")
def book_homage(body: HomageBookingIn, session: Session = Depends(get_session)):
    """MOCKED: Homage has no public API. Returns a fake confirmation for the demo."""
    appt = session.get(Appointment, body.appointment_id)
    if not appt:
        raise HTTPException(404, "Appointment not found")
    booking = homage_mock.book_escort(appt)
    appt.escort_booked = True
    appt.escort_ref = booking["booking_ref"]
    session.add(appt)
    session.commit()
    return booking
