"""What happens when the senior replies, or the caregiver writes to the senior."""
from __future__ import annotations

from datetime import timedelta

from sqlmodel import Session, select

from ..models import Message, ReminderEvent
from ..schemas import ReplyClassification
from . import ai
from .alerts import raise_alert
from .clock import now
from .family import senior_of
from .i18n import phrase
from .language import detect_language, supported_or
from .quick_reply import quick_answer
from .scheduler import MAX_NUDGES, caregiver_name, queue_for_senior, slot_of

_STATUS = {"TAKEN": "taken", "NOT_TAKEN": "not_taken"}
_CLEAR = {"TAKEN", "NOT_TAKEN", "SYMPTOM"}  # answers that stop the repeat reminders


def reply_from_text(session: Session, family_id: int, text: str, preferred_lang: str) -> dict:
    """A typed reply, with as few AI calls as possible:
    a clear "sudah" / "belum" = no AI call; English = 1 call (classify); other languages = 1 call
    (translate AND classify together)."""
    lang = detect_language(text, preferred_lang)
    quick = quick_answer(text)
    if quick:
        result, english = quick
        if lang == "en":
            english = text
    elif lang == "en":
        english, result = text, None
    else:
        english, result = ai.understand_reply(text, lang)
    return handle_senior_reply(session, family_id, text, english, lang, result=result)


def handle_senior_reply(session: Session, family_id: int, original: str, english: str, lang: str,
                        audio_path: str | None = None, result: ReplyClassification | None = None) -> dict:
    """`result`: the classification if already known (quick answer or combined AI call)."""
    senior = senior_of(session, family_id)
    if result is None:
        result = quick_answer(original)[0] if quick_answer(original) else ai.classify_reply(original, english)
    if ai.is_emergency(original, english):  # the safety backstop runs whichever way it was classified
        result.emergency, result.category = True, "SYMPTOM"

    # Link the reply to the latest reminder sent in the last 3 hours.
    event = session.exec(
        select(ReminderEvent).where(ReminderEvent.family_id == family_id,
                                    ReminderEvent.status.in_(["sent", "missed"]),
                                    ReminderEvent.sent_at >= now() - timedelta(hours=3))
        .order_by(ReminderEvent.sent_at.desc())
    ).first()
    # Only a clear answer stops the repeats. "ok", "ah" or a silent voice note (OTHER) and
    # questions keep the reminder open, and the bot asks again for "sudah" or "belum".
    clear = result.emergency or result.category in _CLEAR
    ask_again = bool(event) and not clear and event.status == "sent"
    if event:
        # One reply (voice or text) answers every medicine sent at that time, e.g. all of 08:00.
        for item in slot_of(session, event, ["sent", "missed"]) or [event]:
            item.reply_text, item.reply_english, item.category = original, english, result.category
            if result.category in _STATUS:
                item.status = _STATUS[result.category]
            elif result.category == "SYMPTOM" and re_taken(english):
                item.status = "taken"
            if clear:
                item.nudges = MAX_NUDGES  # she answered: stop repeating (Daniel still gets any alert below)
            session.add(item)

    message = Message(family_id=family_id, direction="from_senior", original_text=original,
                      translated_text=english, language=lang, audio_path=audio_path, category=result.category)
    session.add(message)

    who = senior.display_name if senior else "Senior"
    if result.emergency:
        raise_alert(session, family_id, "emergency", emergency=True,
                    text=f"Possible emergency: {who} said \"{english}\". Call her now. If you cannot reach her, call 995.")
    elif result.category == "SYMPTOM":
        raise_alert(session, family_id, "symptom", f"{who} said: \"{english}\"")
    elif result.category == "QUESTION":
        raise_alert(session, family_id, "question", f"{who} asked: \"{english}\"")
    elif result.category == "NOT_TAKEN":
        raise_alert(session, family_id, "missed_dose", f"{who} has not taken her medicine: \"{english}\"")

    # Short spoken answer back to the senior (fixed phrases, never medical advice).
    key = {"TAKEN": "ack_taken", "SYMPTOM": "ack_symptom"}.get(result.category, "ack_other")
    if ask_again and result.category != "QUESTION":
        key = "ask_again"  # unclear reply: ask again instead of "I'll tell Daniel"
    if senior:
        # Answer in the language she just used (she said "I took it" = English reply).
        # Reminders keep using her chosen language, so one English word doesn't change them.
        reply_lang = supported_or(lang, senior.preferred_language)
        ack = phrase(key, reply_lang, who=senior.address_as, caregiver=caregiver_name(session, family_id))
        if ask_again and key != "ask_again":  # a question: pass it on to Daniel AND ask again
            ack += " " + phrase("ask_again", reply_lang, who=senior.address_as)
        queue_for_senior(session, family_id, ack, reply_lang, demo_key=key)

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
