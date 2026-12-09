"""Endpoints used only by the Telegram bot (it never talks to the database directly)."""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlmodel import Session, select

from ..config import get_settings
from ..db import get_session
from ..models import OutboxMessage
from ..schemas import LanguageIn, RegisterChatIn
from ..services.family import caregiver_of, current_family, senior_by_chat, senior_of
from ..services.i18n import phrase

router = APIRouter(tags=["bot"])


@router.post("/bot/register")
def register(body: RegisterChatIn, session: Session = Depends(get_session)):
    """Link a Telegram chat to the demo senior, or to the caregiver for alerts (role="caregiver").

    One chat has one role: the last /start decides. Use /demo/reset to start over.
    """
    family = current_family(session)
    senior = senior_of(session, family.id)
    caregiver = caregiver_of(session, family.id)
    if body.role == "caregiver":
        caregiver.telegram_chat_id = body.chat_id
        if senior.telegram_chat_id == body.chat_id:
            senior.telegram_chat_id = None  # this chat switched from senior to caregiver
        session.add_all([caregiver, senior])
        session.commit()
        return {"caregiver": caregiver.name,
                "welcome": f"Hi {caregiver.name}, this chat now gets Carekaki alerts about {senior.display_name}: "
                           "missed medicines, symptoms, emergencies and new documents."}
    if not senior_by_chat(session, body.chat_id):
        senior.telegram_chat_id = body.chat_id
        if caregiver and caregiver.telegram_chat_id == body.chat_id:
            caregiver.telegram_chat_id = None  # this chat switched from caregiver to senior
            session.add(caregiver)
        session.add(senior)
        session.commit()
    return {"senior": senior.display_name,
            "welcome": phrase("welcome", senior.preferred_language, who=senior.address_as)}


@router.post("/senior/language")
def set_language(body: LanguageIn, session: Session = Depends(get_session)):
    """Set the language for reminders and replies. Used by the bot's language buttons (with chat_id)
    and by the web app (without). Replies still follow the language she actually speaks."""
    senior = senior_by_chat(session, body.chat_id) if body.chat_id else senior_of(session, current_family(session).id)
    if not senior:
        raise HTTPException(404, "This chat is not linked to a senior. Send /start first.")
    senior.preferred_language = body.language
    session.add(senior)
    session.commit()
    return {"language": senior.preferred_language,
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
