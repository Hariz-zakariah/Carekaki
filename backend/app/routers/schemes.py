from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from ..db import get_session
from ..models import SchemeMatch
from ..rules import schemes as rules
from ..schemas import SchemeProfile
from ..services import ai
from ..services.family import current_family, senior_of

router = APIRouter(tags=["schemes"])


@router.post("/schemes/check")
def check(profile: SchemeProfile | None = None, session: Session = Depends(get_session)):
    """FIXED rules decide eligibility. Missing fields are filled from the senior's profile."""
    family = current_family(session)
    senior = senior_of(session, family.id)
    data = {
        "age": senior.age, "citizenship": senior.citizenship, "adl_help_count": senior.adl_help_count,
        "household_income_per_person": senior.household_income_per_person,
        "lives_with_caregiver": senior.lives_with_caregiver,
    }
    if profile:
        data.update({k: v for k, v in profile.model_dump().items() if v is not None})
    results = rules.check(data)
    for r in results:
        if r["may_qualify"]:
            session.add(SchemeMatch(family_id=family.id, scheme_id=r["id"], name=r["name"],
                                    reasons="; ".join(r["reasons"])))
    session.commit()
    return {"profile": data, "results": results}


@router.get("/schemes/explain/{scheme_id}")
def explain(scheme_id: str):
    """AI only rewrites the fixed next steps in plain language. It adds no facts."""
    steps = rules.next_steps(scheme_id)
    if not steps:
        raise HTTPException(404, "Unknown scheme")
    try:
        plain = ai.plain_language(steps)
    except ai.AIError:
        plain = steps
    return {"id": scheme_id, "next_steps": plain, "original": steps}
