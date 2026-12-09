"""GP clinic view: the day's bookings (accept, move, cancel), a patient's summary, and after the
visit the note and papers.

No login for the hackathon demo. A real clinic login must come before any launch.
"""
import uuid
from datetime import date, datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlmodel import Session

from ..config import get_settings
from ..db import get_session
from ..models import Appointment, VisitPaper
from ..services import gp
from ..services.clock import now

router = APIRouter(prefix="/gp", tags=["gp clinic"])


PAPER_TYPES = {"application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
PAPER_KINDS = ["MC", "Referral letter", "Prescription", "Lab result", "Memo", "Other"]
MAX_BYTES = 10 * 1024 * 1024


class NoteIn(BaseModel):
    text: str = Field(default="", max_length=1000)


class MoveIn(BaseModel):
    starts_at: str
    message: str = Field(default="", max_length=200)


class CancelIn(BaseModel):
    reason: str = Field(min_length=1, max_length=200)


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


def _done(appt: Appointment) -> dict:
    return {"id": appt.id, "status": gp.status_of(appt), "starts_at": appt.starts_at, "message": appt.clinic_message}


def _open_booking(session: Session, appointment_id: int) -> Appointment:
    appt = _gp_appointment(session, appointment_id)
    if appt.clinic_status == "cancelled":
        raise HTTPException(409, "This booking was cancelled")
    return appt


@router.post("/appointments/{appointment_id}/accept")
def accept(appointment_id: int, session: Session = Depends(get_session)):
    return _done(gp.accept(session, _open_booking(session, appointment_id)))


@router.get("/appointments/{appointment_id}/free-slots")
def free_slots(appointment_id: int, session: Session = Depends(get_session)):
    return {"slots": [s.isoformat() for s in gp.free_slots(session, _gp_appointment(session, appointment_id))]}


@router.post("/appointments/{appointment_id}/move")
def move(appointment_id: int, body: MoveIn, session: Session = Depends(get_session)):
    appt = _open_booking(session, appointment_id)
    try:
        starts = datetime.fromisoformat(body.starts_at)
    except ValueError as err:
        raise HTTPException(422, "starts_at must look like 2026-12-10T11:00") from err
    if not gp.is_open(starts):
        raise HTTPException(409, "The clinic is closed then")
    if gp.is_full(session, starts, ignore=appt.id):
        raise HTTPException(409, "That hour is full")
    return _done(gp.move(session, appt, starts, body.message.strip()))


@router.post("/appointments/{appointment_id}/cancel")
def cancel(appointment_id: int, body: CancelIn, session: Session = Depends(get_session)):
    return _done(gp.cancel(session, _open_booking(session, appointment_id), body.reason.strip()))


@router.post("/appointments/{appointment_id}/seen")
def seen(appointment_id: int, session: Session = Depends(get_session)):
    return _done(gp.mark_seen(session, _open_booking(session, appointment_id)))


@router.post("/appointments/{appointment_id}/papers")
async def add_paper(appointment_id: int, file: UploadFile = File(...), kind: str = Form("Other"),
                    session: Session = Depends(get_session)):
    appt = _open_booking(session, appointment_id)
    mime = (file.content_type or "").lower().replace("image/jpg", "image/jpeg")
    if mime not in PAPER_TYPES:
        raise HTTPException(415, "Add a PDF or a photo (JPG, PNG, WEBP)")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File is larger than 10 MB")
    path = get_settings().upload_dir / f"paper-{uuid.uuid4().hex}{PAPER_TYPES[mime]}"
    path.write_bytes(data)
    paper = VisitPaper(family_id=appt.family_id, appointment_id=appt.id, kind=kind if kind in PAPER_KINDS else "Other",
                       filename=file.filename or path.name, mime_type=mime, file_path=str(path))
    session.add(paper)
    session.commit()
    session.refresh(paper)
    return gp._paper_out(paper)


@router.delete("/appointments/{appointment_id}/papers/{paper_id}")
def remove_paper(appointment_id: int, paper_id: int, session: Session = Depends(get_session)):
    paper = session.get(VisitPaper, paper_id)
    if not paper or paper.appointment_id != appointment_id or paper.sent_at:
        raise HTTPException(404, "No unsent paper with that id")
    session.delete(paper)
    session.commit()
    return {"ok": True}


@router.get("/papers/{paper_id}/file")
def paper_file(paper_id: int, session: Session = Depends(get_session)):
    """The clinic opens a paper it added (before or after sending)."""
    paper = session.get(VisitPaper, paper_id)
    if not paper:
        raise HTTPException(404, "No such paper")
    _gp_appointment(session, paper.appointment_id)
    return FileResponse(paper.file_path, media_type=paper.mime_type, filename=paper.filename)


@router.post("/appointments/{appointment_id}/note")
def note(appointment_id: int, body: NoteIn, session: Session = Depends(get_session)):
    appt = _gp_appointment(session, appointment_id)
    text = body.text.strip()
    unsent = gp.unsent_papers(session, appt)
    if not text and not unsent:
        raise HTTPException(422, "Write the note or add a paper first")
    saved, sent_to = gp.write_note(session, appt, text or "Papers from your visit are attached.")
    return {"id": saved.id, "sent_to": sent_to}
