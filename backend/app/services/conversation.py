"""What happens when the senior replies, or the caregiver writes to the senior."""
from __future__ import annotations

from datetime import timedelta

from sqlmodel import Session, select

from ..models import Alert, Message, ReminderEvent
from . import ai
from .clock import now
from .family import senior_of
from .i18n import phrase
from .scheduler import caregiver_name, queue_for_senior

_STATUS = {"TAKEN": "taken", "NOT_TAKEN": "not_taken"}


def handle_senior_reply(session: Session, family_id: int, original: str, english: str, lang: str,
                        audio_path: str | None = None) -> dict:
    senior = senior_of(session, family_id)
    result = ai.classify_reply(original, english)

    # Link the reply to the latest reminder sent in the last 3 hours.
    event = session.exec(
        select(ReminderEvent).where(ReminderEvent.family_id == family_id,
                                    ReminderEvent.status.in_(["sent", "missed"]),
                                    ReminderEvent.sent_at >= now() - timedelta(hours=3))
        .order_by(ReminderEvent.sent_at.desc())
    ).first()
    if event:
        event.reply_text, event.reply_english, event.category = original, english, result.category
        if result.category in _STATUS:
            event.status = _STATUS[result.category]
        elif result.category == "SYMPTOM" and re_taken(english):
            event.status = "taken"
        session.add(event)

    message = Message(family_id=family_id, direction="from_senior", original_text=original,
                      translated_text=english, language=lang, audio_path=audio_path, category=result.category)
    session.add(message)

    who = senior.display_name if senior else "Senior"
    if result.emergency:
        session.add(Alert(family_id=family_id, kind="emergency", emergency=True,
                          text=f"Possible emergency: {who} said \"{english}\". Call her now. If you cannot reach her, call 995."))
    elif result.category == "SYMPTOM":
        session.add(Alert(family_id=family_id, kind="symptom", text=f"{who} said: \"{english}\""))
    elif result.category == "QUESTION":
        session.add(Alert(family_id=family_id, kind="question", text=f"{who} asked: \"{english}\""))
    elif result.category == "NOT_TAKEN":
        session.add(Alert(family_id=family_id, kind="missed_dose", text=f"{who} has not taken her medicine: \"{english}\""))

    # Short spoken answer back to the senior (fixed phrases, never medical advice).
    key = {"TAKEN": "ack_taken", "SYMPTOM": "ack_symptom"}.get(result.category, "ack_other")
    if senior:
        ack = phrase(key, senior.preferred_language, who=senior.address_as, caregiver=caregiver_name(session, family_id))
        queue_for_senior(session, family_id, ack, senior.preferred_language, demo_key=key)

    session.commit()
    session.refresh(message)
    return {"message": message, "classification": result.model_dump(), "reminder_id": event.id if event else None}


def re_taken(english: str) -> bool:
    text = english.lower()
    return any(w in text for w in ("took", "taken", "have eaten", "ate it"))


def send_to_senior(session: Session, family_id: int, text_en: str) -> Message:
    senior = senior_of(session, family_id)
    lang = senior.preferred_language if senior else "en"
    translated = text_en if lang == "en" else ai.translate(text_en, lang)
    audio = queue_for_senior(session, family_id, translated, lang, demo_key="caregiver_reply")
    message = Message(family_id=family_id, direction="to_senior", original_text=translated,
                      translated_text=text_en, language=lang, audio_path=audio)
    session.add(message)
    session.commit()
    session.refresh(message)
    return message
