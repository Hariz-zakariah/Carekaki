"""Helpers to find the demo family. Real auth is out of scope.

Two synthetic profiles: "grandma" (Siti Aminah, 81) and "daniel" (Daniel Tan, 34, her grandson).
The web app sends an X-Profile header saying whose data to show; anything without it
(e.g. the Telegram bot) gets Grandma's.
"""
from contextvars import ContextVar

from fastapi import HTTPException
from sqlmodel import Session, select

from ..models import Caregiver, Family, Senior


PROFILES = {"grandma": "Aminah family (synthetic)", "daniel": "Daniel Tan (synthetic)"}
_profile: ContextVar[str] = ContextVar("carekaki_profile", default="grandma")


def set_profile(profile: str | None) -> None:
    _profile.set(profile if profile in PROFILES else "grandma")


def current_profile() -> str:
    return _profile.get()


def current_family(session: Session) -> Family:
    family = session.exec(select(Family).where(Family.name == PROFILES[current_profile()])).first()
    family = family or session.exec(select(Family).order_by(Family.id)).first()
    if not family:
        raise HTTPException(404, "No family yet - restart the backend to seed demo data")
    return family


def senior_of(session: Session, family_id: int) -> Senior:
    return session.exec(select(Senior).where(Senior.family_id == family_id)).first()


def caregiver_of(session: Session, family_id: int) -> Caregiver:
    return session.exec(select(Caregiver).where(Caregiver.family_id == family_id)).first()


def senior_by_chat(session: Session, chat_id: int) -> Senior | None:
    return session.exec(select(Senior).where(Senior.telegram_chat_id == chat_id)).first()


def caregiver_by_chat(session: Session, chat_id: int) -> Caregiver | None:
    return session.exec(select(Caregiver).where(Caregiver.telegram_chat_id == chat_id)).first()
