"""FIXED, hand-written eligibility rules. No AI here.

Results say "may qualify", never "qualifies": only the agency decides.
"""
from .scheme_config import SCHEMES


def check(profile: dict) -> list[dict]:
    results = []
    for scheme_id, s in SCHEMES.items():
        reasons, missing, ok = [], [], True

        def need(field, test, reason_ok, reason_fail):
            nonlocal ok
            value = profile.get(field)
            if value is None:
                missing.append(field)
                return
            if test(value):
                reasons.append(reason_ok)
            else:
                ok = False
                reasons.append(reason_fail)

        if "min_age" in s:
            need("age", lambda v: v >= s["min_age"], f"Age {s['min_age']}+", f"Must be {s['min_age']} or older")
        if "min_adl_help" in s:
            need("adl_help_count", lambda v: v >= s["min_adl_help"],
                 f"Needs help with {s['min_adl_help']}+ daily activities",
                 f"Needs help with at least {s['min_adl_help']} daily activities")
        if "max_income_per_person" in s:
            need("household_income_per_person", lambda v: v <= s["max_income_per_person"],
                 f"Income per person within S${s['max_income_per_person']:,}",
                 f"Income per person above S${s['max_income_per_person']:,}")
        if "citizenship" in s:
            need("citizenship", lambda v: v in s["citizenship"], "Citizenship matches",
                 "Citizenship does not match")

        results.append({
            "id": scheme_id,
            "name": s["name"],
            "may_qualify": ok and not missing,
            "reasons": reasons,
            "missing_info": missing,
            "amount_text": s["amount_text"],
            "link": s["link"],
            "verify_note": "Amounts and rules must be verified with AIC.",
        })
    return results


def next_steps(scheme_id: str) -> str | None:
    s = SCHEMES.get(scheme_id)
    return s["next_steps"] if s else None
