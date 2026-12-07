from fastapi import APIRouter, Depends
from sqlmodel import Session

from ..db import get_session
from ..services.family import current_family
from .today import reminders_for_today

router = APIRouter(tags=["reminders"])


@router.get("/reminders/today")
def get_today(session: Session = Depends(get_session)):
    return reminders_for_today(session, current_family(session).id)
