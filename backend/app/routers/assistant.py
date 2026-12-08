"""Ask Carekaki: read a request (Gemini, with fixed rules as backup) and check booking slots."""
import logging
import re
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..db import get_session
from ..models import Appointment
from ..schemas import AssistantIn, SlotCheckIn
from ..services import ai
from ..services.assistant_rules import check_slot, rules_parse
from ..services.clock import now
from ..services.family import current_family

router = APIRouter(tags=["assistant"])
log = logging.getLogger("carekaki.assistant")


@router.post("/assistant/parse")
def parse(body: AssistantIn):
    text = body.text.strip()[:500]
    if not text:
        raise HTTPException(422, "Say or type something first")
    rules = rules_parse(text, now().date())
    try:
        result = ai.parse_request(text, body.expecting).model_dump()
        source = "rules" if ai.get_settings().effective_ai_provider == "mock" else "gemini"
    except ai.AIError as err:
        log.warning("assistant falling back to rules: %s", err)
        result, source = rules, "rules"
    # Keep only well-formed values; fill gaps the model missed from the rules.
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", result.get("date") or ""):
        result["date"] = rules["date"]
    if not re.fullmatch(r"\d{2}:\d{2}", result.get("time") or ""):
        result["time"] = rules["time"]
    for key in ("clinic", "answer"):
        result[key] = result.get(key) or rules[key]
    if result.get("intent") in (None, "", "unknown"):
        result["intent"] = rules["intent"]
    return {**result, "source": source}


@router.post("/appointments/check")
def check(body: SlotCheckIn, session: Session = Depends(get_session)):
    try:
        starts = datetime.fromisoformat(body.starts_at)
    except ValueError as err:
        raise HTTPException(422, "starts_at must look like 2026-12-12T10:00") from err
    family = current_family(session)
    booked = [
        (a.starts_at, a.ends_at, a.title)
        for a in session.exec(select(Appointment).where(Appointment.family_id == family.id)).all()
        if a.id != body.ignore_id
    ]
    return check_slot(body.location or "The clinic", starts, booked, now())
