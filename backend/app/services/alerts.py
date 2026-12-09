"""Alerts for the caregiver. Every alert goes through raise_alert(), so none can be missed:
it is saved for the dashboard and, if the caregiver linked their Telegram, also sent there."""
from __future__ import annotations

from typing import Optional

from sqlmodel import Session

from ..models import Alert, OutboxMessage
from .family import caregiver_of

ICONS = {"emergency": "🚨", "symptom": "⚠️", "missed_dose": "💊", "question": "❓", "new_document": "📄", "visit_note": "🩺"}


def raise_alert(session: Session, family_id: int, kind: str, text: str,
                emergency: bool = False, link: Optional[str] = None) -> Alert:
    """Save the alert, and queue it for the caregiver's Telegram. The caller commits."""
    alert = Alert(family_id=family_id, kind=kind, text=text, emergency=emergency, link=link)
    session.add(alert)
    caregiver = caregiver_of(session, family_id)
    if caregiver and caregiver.telegram_chat_id:
        session.add(OutboxMessage(chat_id=caregiver.telegram_chat_id, text=f"{ICONS.get(kind, '🔔')} {text}"))
    return alert
