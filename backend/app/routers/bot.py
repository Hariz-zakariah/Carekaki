"""Endpoints used only by the Telegram bot (it never talks to the database directly)."""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlmodel import Session, select

from ..config import get_settings
from ..db import get_session
from ..models import OutboxMessage, Senior
from ..schemas import RegisterChatIn
from ..services.family import current_family, senior_by_chat
from ..services.i18n import phrase

router = APIRouter(tags=["bot"])


@router.post("/bot/register")
def register(body: RegisterChatIn, session: Session = Depends(get_session)):
    """Link a Telegram chat to the demo senior (first /start wins; use /demo/reset to redo)."""
    senior = senior_by_chat(session, body.chat_id)
    if not senior:
        family = current_family(session)
        senior = session.exec(select(Senior).where(Senior.family_id == family.id)).first()
        senior.telegram_chat_id = body.chat_id
        session.add(senior)
        session.commit()
    return {"senior": senior.display_name,
            "welcome": phrase("welcome", senior.preferred_language, who=senior.address_as)}


@router.get("/bot/outbox")
def outbox(session: Session = Depends(get_session)):
    items = session.exec(select(OutboxMessage).where(OutboxMessage.sent == False)  # noqa: E712
                         .order_by(OutboxMessage.id)).all()
    return [{**i.model_dump(), "audio_url": f"/audio/{i.audio_file}" if i.audio_file else None} for i in items]


@router.post("/bot/outbox/{item_id}/sent")
def mark_sent(item_id: int, session: Session = Depends(get_session)):
    item = session.get(OutboxMessage, item_id)
    if not item:
        raise HTTPException(404, "Not found")
    item.sent = True
    session.add(item)
    session.commit()
    return {"ok": True}


@router.get("/audio/{name}")
def audio(name: str):
    path = (get_settings().audio_dir / name).resolve()
    if path.parent != get_settings().audio_dir.resolve() or not path.exists():
        raise HTTPException(404, "Audio not found")
    return FileResponse(path, media_type="audio/mpeg")
