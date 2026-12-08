"""Helpers to find the demo family. One family per install; real auth is out of scope."""
from fastapi import HTTPException
from sqlmodel import Session, select

from ..models import Caregiver, Family, Senior


def current_family(session: Session) -> Family:
    family = session.exec(select(Family).order_by(Family.id)).first()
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
