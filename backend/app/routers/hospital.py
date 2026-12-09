"""HealthHub-style e-services on MOCK hospital data: appointments (queue, reschedule, cancel),
bills, medicine refills, health records, CHAS and Healthier SG. Sample data only."""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..models import Appointment, Medication
from ..services import gp
from ..services import hospital_mock as hm
from ..services.assistant_rules import check_slot
from ..services.clock import now
from ..services.family import current_family

router = APIRouter(tags=["hospital (mock)"])


class PayIn(BaseModel):
    method: str = "PayNow"  # PayNow | Card | MediSave


class RefillIn(BaseModel):
    medicines: list[str]
    method: str = "delivery"  # delivery | pickup
    address: str = ""
    leave_at_door: bool = False


class RescheduleIn(BaseModel):
    starts_at: str


def _appt(session: Session, appt_id: int) -> Appointment:
    appt = session.get(Appointment, appt_id)
    if not appt:
        raise HTTPException(404, "Appointment not found")
    return appt


# ---------------------------------------------------------------- appointments
@router.get("/appointments/upcoming")
def upcoming(session: Session = Depends(get_session)):
    family = current_family(session)
    rows = session.exec(select(Appointment).where(Appointment.family_id == family.id, Appointment.starts_at >= now())
                        .order_by(Appointment.starts_at)).all()
    q = hm.state(now().date())["queue"]
    return [{**a.model_dump(), "queue": q.get(a.id), "can_register": (a.starts_at - now()).days < 2} for a in rows]


@router.post("/appointments/{appt_id}/register")
def register(appt_id: int, session: Session = Depends(get_session)):
    appt = _appt(session, appt_id)
    if (appt.starts_at - now()).days >= 2:
        raise HTTPException(409, "Registration opens 2 days before the appointment")
    return hm.register_queue(now().date(), appt.id, appt.starts_at)


@router.patch("/appointments/{appt_id}")
def reschedule(appt_id: int, body: RescheduleIn, session: Session = Depends(get_session)):
    appt = _appt(session, appt_id)
    try:
        starts = datetime.fromisoformat(body.starts_at)
    except ValueError as err:
        raise HTTPException(422, "starts_at must look like 2026-12-12T10:00") from err
    family = current_family(session)
    booked = [(a.starts_at, a.ends_at, a.title) for a in session.exec(
        select(Appointment).where(Appointment.family_id == family.id, Appointment.id != appt.id)).all()]
    check = check_slot(appt.location or "The clinic", starts, booked, now())
    if not check["available"]:
        return {"ok": False, **check}
    length = appt.ends_at - appt.starts_at
    appt.starts_at, appt.ends_at = starts, starts + length
    if gp.is_gp(appt.location):  # a new time at her GP needs the clinic's answer again
        appt.clinic_status, appt.clinic_message = "requested", None
    session.add(appt)
    session.commit()
    session.refresh(appt)
    hm.state(now().date())["queue"].pop(appt.id, None)
    return {"ok": True, "appointment": appt}


@router.delete("/appointments/{appt_id}")
def cancel(appt_id: int, session: Session = Depends(get_session)):
    appt = _appt(session, appt_id)
    session.delete(appt)
    session.commit()
    hm.state(now().date())["queue"].pop(appt_id, None)
    return {"ok": True}


# ---------------------------------------------------------------- bills
@router.get("/bills")
def bills():
    items = hm.state(now().date())["bills"]
    due = [b for b in items if b["status"] == "due"]
    return {"sample_data": True, "total_due": round(sum(b["amount"] for b in due), 2), "bills": items}


@router.post("/bills/{bill_id}/pay")
def pay(bill_id: int, body: PayIn):
    if body.method not in ("PayNow", "Card", "MediSave"):
        raise HTTPException(422, "Choose PayNow, Card or MediSave")
    bill = hm.pay_bill(now().date(), bill_id, body.method)
    if not bill:
        raise HTTPException(404, "Bill not found")
    return bill


# ---------------------------------------------------------------- medicine refills
@router.get("/refills")
def refills(session: Session = Depends(get_session)):
    family = current_family(session)
    meds = session.exec(select(Medication).where(Medication.family_id == family.id, Medication.status != "stopped")).all()
    requests = hm.state(now().date())["refills"]
    # Medicines with a refill already on the way: no more "running out" alerts for them.
    on_the_way = {name for r in requests if r["status"] not in ("Delivered", "Collected") for name in r["medicines"]}
    items = []
    for m in meds:
        days = hm.supply_days_left(m.id)
        requested = m.name in on_the_way
        items.append({"id": m.id, "name": m.name, "strength": m.strength, "days_left": days,
                      "requested": requested, "can_refill": days <= 14 and not requested})
    return {"sample_data": True, "medicines": sorted(items, key=lambda i: i["days_left"]), "requests": requests}


@router.post("/refills")
def request_refill(body: RefillIn):
    if not body.medicines:
        raise HTTPException(422, "Choose at least one medicine")
    if body.method not in ("delivery", "pickup"):
        raise HTTPException(422, "Choose delivery or pickup")
    if body.method == "delivery" and not body.address.strip():
        raise HTTPException(422, "Add the delivery address")
    return hm.request_refill(now().date(), body.medicines, body.method, body.address.strip(), body.leave_at_door)


# ---------------------------------------------------------------- records, CHAS, Healthier SG
@router.get("/health-records")
def health_records():
    return hm.health_records(now().date())


@router.get("/chas")
def chas():
    return {**hm.chas(now().date()), "healthier_sg": hm.healthier_sg(now().date())}
