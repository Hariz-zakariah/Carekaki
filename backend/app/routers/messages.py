import logging
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select

from ..db import get_session
from ..models import Message, OutboxMessage
from ..schemas import ToSeniorIn
from ..services import ai, speech
from ..services.conversation import handle_senior_reply, send_to_senior
from ..services.family import caregiver_by_chat, current_family, senior_by_chat, senior_of

router = APIRouter(tags=["messages"])
log = logging.getLogger("carekaki.messages")
NO_WORDS = "(voice note with no clear words)"


@router.get("/messages")
def list_messages(session: Session = Depends(get_session)):
    family = current_family(session)
    return session.exec(select(Message).where(Message.family_id == family.id).order_by(Message.created_at)).all()


@router.post("/messages/from-senior")
async def from_senior(
    chat_id: Optional[int] = Form(None),
    text: Optional[str] = Form(None),
    audio: Optional[UploadFile] = File(None),
    session: Session = Depends(get_session),
):
    """Called by the Telegram bot with a voice note (or typed text) from the senior."""
    caregiver = caregiver_by_chat(session, chat_id) if chat_id else None
    if caregiver:  # the caregiver's alert chat: never count this as the senior's answer
        session.add(OutboxMessage(chat_id=chat_id, text="This chat only receives alerts. "
                                  "To message your family member, use the Carekaki dashboard."))
        session.commit()
        return {"ignored": "caregiver chat"}
    senior = senior_by_chat(session, chat_id) if chat_id else None
    if not senior:
        senior = senior_of(session, current_family(session).id)
    try:
        if audio is not None:
            data = await audio.read()
            try:
                transcript = speech.transcribe(data, audio.content_type or "audio/ogg")
                original, english, lang = transcript.original, transcript.english, transcript.language
            except ai.AIError as err:
                # Silence or noise: don't fail. Treat it as an unclear reply, so the bot asks again.
                log.warning("voice note not understood, treating it as unclear: %s", err)
                original, english, lang = "", "", senior.preferred_language
            if not original.strip():
                english = NO_WORDS
        elif text:
            lang = senior.preferred_language
            original = text
            english = text if lang == "en" else ai.translate(text, "en")
        else:
            raise HTTPException(400, "Send audio or text")
    except ai.AIError as err:
        raise HTTPException(502, f"Could not understand the voice note: {err}") from err
    return handle_senior_reply(session, senior.family_id, original, english, lang)


@router.post("/messages/to-senior")
def to_senior(body: ToSeniorIn, session: Session = Depends(get_session)):
    """Caregiver types English; the senior hears it in her language."""
    try:
        return send_to_senior(session, current_family(session).id, body.text)
    except ai.AIError as err:
        raise HTTPException(502, str(err)) from err
