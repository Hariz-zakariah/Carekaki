"""Hidden demo controls so the full loop can run on stage without waiting for real times."""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..db import get_engine, get_session, reset_db
from ..models import Medication, ReminderEvent
from ..schemas import SimulateReplyIn
from ..seed import seed_if_empty
from ..services import ai
from ..services.clock import now
from ..services.conversation import handle_senior_reply
from ..services.family import current_family, senior_of
from ..services.scheduler import send_reminder

router = APIRouter(prefix="/demo", tags=["demo"])


@router.post("/send-reminder-now")
def send_reminder_now(session: Session = Depends(get_session)):
    family = current_family(session)
    start = now().replace(hour=0, minute=0, second=0)
    event = session.exec(
        select(ReminderEvent).where(ReminderEvent.family_id == family.id, ReminderEvent.status == "scheduled",
                                    ReminderEvent.scheduled_at >= start,
                                    # Today only: late in the evening, tomorrow's 08:00 must not be sent now.
                                    ReminderEvent.scheduled_at < start + timedelta(days=1))
        .order_by(ReminderEvent.scheduled_at)
    ).first()
    if not event:
        med = session.exec(select(Medication).where(Medication.family_id == family.id,
                                                    Medication.status == "confirmed")).first()
        if not med:
            raise HTTPException(400, "No confirmed medicines to remind about")
        event = ReminderEvent(family_id=family.id, medication_id=med.id, scheduled_at=now())
        session.add(event)
        session.commit()
        session.refresh(event)
    return send_reminder(session, event)


@router.post("/simulate-reply")
def simulate_reply(body: SimulateReplyIn, session: Session = Depends(get_session)):
    """Pretend the senior replied (backup if Telegram or the microphone fails on stage)."""
    family = current_family(session)
    senior = senior_of(session, family.id)
    lang = senior.preferred_language
    english = body.text if lang == "en" else ai.translate(body.text, "en")
    return handle_senior_reply(session, family.id, body.text, english, lang)


@router.post("/reset")
def reset(session: Session = Depends(get_session)):
    session.close()
    reset_db()
    with Session(get_engine()) as fresh:
        seed_if_empty(fresh)
    return {"ok": True}


@router.post("/time-travel-missed")
def mark_latest_missed(session: Session = Depends(get_session)):
    """Make the latest sent reminder slot look too old, so it is flagged as missed now."""
    from ..services.scheduler import mark_missed, missed_after, slot_of

    event = session.exec(select(ReminderEvent).where(ReminderEvent.status == "sent")
                         .order_by(ReminderEvent.sent_at.desc())).first()
    if not event:
        raise HTTPException(400, "Send a reminder first")
    for item in slot_of(session, event, ["sent"]):
        item.sent_at = now() - missed_after() - timedelta(minutes=1)
        session.add(item)
    session.commit()
    mark_missed(session)
    return {"ok": True}
