import json
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlmodel import Session, select

from ..config import get_settings
from ..db import get_session
from ..models import MedicalDocument
from ..schemas import ConfirmRequest, Draft
from ..services import ai
from ..services.alerts import raise_alert
from ..services.family import caregiver_by_chat, caregiver_of, current_family, senior_by_chat, senior_of
from ..services.i18n import phrase
from ..services.records import apply_confirmed, build_draft, current_medicines
from ..services.scheduler import queue_for_senior

router = APIRouter(tags=["documents"])

ALLOWED = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "application/pdf": ".pdf"}
MAX_BYTES = 10 * 1024 * 1024


def _out(doc: MedicalDocument) -> dict:
    data = doc.model_dump(exclude={"file_path", "extraction_json"})
    data["draft"] = json.loads(doc.extraction_json or "{}")
    data["file_url"] = f"/documents/{doc.id}/file" if doc.file_path else None
    return data


@router.post("/documents/upload")
async def upload(
    file: UploadFile = File(...),
    source: str = Form("web"),
    uploaded_by: str = Form("caregiver"),
    chat_id: Optional[int] = Form(None),
    session: Session = Depends(get_session),
):
    mime = (file.content_type or "").lower()
    if mime == "image/jpg":
        mime = "image/jpeg"
    if mime not in ALLOWED:
        raise HTTPException(415, "Please upload a photo (JPG/PNG/WEBP) or a PDF")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File is larger than 10 MB")

    caregiver = caregiver_by_chat(session, chat_id) if chat_id else None
    if caregiver:  # sent from the caregiver's own Telegram: it's the caregiver's upload, not the senior's
        uploaded_by = "caregiver"
    senior = senior_by_chat(session, chat_id) if chat_id else None
    family_id = caregiver.family_id if caregiver else senior.family_id if senior else current_family(session).id
    path = get_settings().upload_dir / f"{uuid.uuid4().hex}{ALLOWED[mime]}"
    path.write_bytes(data)

    current = current_medicines(session, family_id)
    doc = MedicalDocument(family_id=family_id, uploaded_by=uploaded_by, source=source,
                          filename=file.filename or path.name, mime_type=mime, file_path=str(path))
    try:
        extraction = ai.extract_document(data, mime, [m.model_dump() for m in current])
        draft = build_draft(extraction, current)
        doc.doc_type, doc.summary_en = draft.doc_type, draft.summary_en
    except ai.AIError as err:
        draft = Draft(unreadable=True)
        doc.error = "The AI could not read this document. Please type the medicines in by hand."
        ai.log.error("extraction failed: %s", err)
    doc.extraction_json = draft.model_dump_json()
    session.add(doc)
    session.commit()
    session.refresh(doc)

    if uploaded_by == "senior":
        who = senior_of(session, family_id)
        caregiver = caregiver_of(session, family_id)
        raise_alert(session, family_id, "new_document", link=f"/records/{doc.id}",
                    text=f"{who.display_name} sent a new {doc.doc_type} - please review.")
        queue_for_senior(session, family_id,
                         phrase("doc_received", who.preferred_language, caregiver=caregiver.name),
                         who.preferred_language, demo_key="doc_received")
        session.commit()
    return _out(doc)


@router.get("/documents")
def list_documents(session: Session = Depends(get_session)):
    family = current_family(session)
    docs = session.exec(select(MedicalDocument).where(MedicalDocument.family_id == family.id)
                        .order_by(MedicalDocument.uploaded_at.desc())).all()
    return [_out(d) for d in docs]


@router.get("/documents/{doc_id}")
def get_document(doc_id: int, session: Session = Depends(get_session)):
    doc = session.get(MedicalDocument, doc_id)
    if not doc:
        raise HTTPException(404, "Document not found")
    return _out(doc)


@router.get("/documents/{doc_id}/file")
def get_document_file(doc_id: int, session: Session = Depends(get_session)):
    doc = session.get(MedicalDocument, doc_id)
    if not doc or not doc.file_path or not Path(doc.file_path).exists():
        raise HTTPException(404, "Original file not available (it is deleted after confirming)")
    return FileResponse(doc.file_path, media_type=doc.mime_type)


@router.post("/documents/{doc_id}/confirm")
def confirm_document(doc_id: int, body: ConfirmRequest, session: Session = Depends(get_session)):
    doc = session.get(MedicalDocument, doc_id)
    if not doc:
        raise HTTPException(404, "Document not found")
    if doc.status == "confirmed":
        raise HTTPException(409, "Already confirmed")
    for med in body.medicines:
        if med.change_type != "STOPPED" and not med.times:
            raise HTTPException(422, f"Set at least one reminder time for {med.name}")
    return apply_confirmed(session, doc, body)
