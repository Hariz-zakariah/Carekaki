"""The patient's side of her GP visits: the doctor's notes and papers, and her sharing choices.

X-Profile says whose account is open. X-Viewer says who is looking (the demo login). When her
caregiver looks at her account, he sees her doctor's papers only if she allows it.
TODO (after the hackathon): real logins instead of these two headers.
"""
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlmodel import Session, select

from ..db import get_session
from ..models import Family, VisitNote, VisitPaper
from ..services import gp
from ..services.family import PROFILES, current_family, current_profile, senior_of

router = APIRouter(tags=["gp visits"])


class SharingIn(BaseModel):
    share_with_gp: Optional[bool] = None
    share_papers_with_caregiver: Optional[bool] = None


def _caregiver_looking(request: Request) -> bool:
    viewer = (request.headers.get("x-viewer") or "").lower()
    return bool(viewer) and viewer in PROFILES and viewer != current_profile()


def _hidden(session: Session, request: Request, family_id: int) -> bool:
    return _caregiver_looking(request) and not gp.papers_to_caregiver(senior_of(session, family_id))


@router.get("/visits")
def visits(request: Request, session: Session = Depends(get_session)):
    """Her GP visit notes, newest first, each with the papers the doctor gave."""
    family = current_family(session)
    hidden = _hidden(session, request, family.id)
    notes = session.exec(select(VisitNote).where(VisitNote.family_id == family.id)
                         .order_by(VisitNote.created_at.desc())).all()
    out = []
    for n in notes:
        papers = session.exec(select(VisitPaper).where(VisitPaper.appointment_id == n.appointment_id,
                                                       VisitPaper.sent_at.is_not(None))).all() if n.appointment_id else []
        papers = [p for p in papers if p.sent_at <= n.created_at]  # the ones sent with this note
        out.append({"id": n.id, "at": n.created_at, "clinic": n.clinic, "doctor": n.doctor,
                    "text": "" if hidden else n.text,
                    "papers": [] if hidden else [gp._paper_out(p) for p in papers],
                    "papers_private": len(papers) if hidden else 0, "private": hidden})
    return out


@router.get("/visit-papers/{paper_id}/file")
def paper_file(paper_id: int, request: Request, session: Session = Depends(get_session)):
    paper = session.get(VisitPaper, paper_id)
    family = current_family(session)
    if not paper or paper.family_id != family.id or not paper.sent_at or _hidden(session, request, family.id):
        raise HTTPException(404, "No such paper")
    if not Path(paper.file_path).exists():
        raise HTTPException(410, "The file is gone")
    return FileResponse(paper.file_path, media_type=paper.mime_type, filename=paper.filename)


def _sharing(senior) -> dict:
    return {"share_with_gp": senior.share_with_gp is not False,
            "share_papers_with_caregiver": senior.share_papers_with_caregiver is not False}


@router.get("/senior/sharing")
def get_sharing(session: Session = Depends(get_session)):
    return _sharing(senior_of(session, current_family(session).id))


@router.post("/senior/sharing")
def set_sharing(body: SharingIn, request: Request, session: Session = Depends(get_session)):
    """Only she changes these. Her caregiver can't, even from her account."""
    if _caregiver_looking(request):
        raise HTTPException(403, "Only she can change who sees her information")
    senior = senior_of(session, current_family(session).id)
    if body.share_with_gp is not None:
        senior.share_with_gp = body.share_with_gp
    if body.share_papers_with_caregiver is not None:
        senior.share_papers_with_caregiver = body.share_papers_with_caregiver
    session.add(senior)
    session.commit()
    return _sharing(senior)
