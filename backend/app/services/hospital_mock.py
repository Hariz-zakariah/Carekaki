"""MOCK "hospital feed": the HealthHub-style data Carekaki would get from public healthcare
systems (NEHR, polyclinics, hospitals). All values are SYNTHETIC sample data for the demo.

State (payments, refills, queue numbers, Healthier SG) lives in memory and resets when the
backend restarts or the demo is reset. Standard library only.
"""
from __future__ import annotations

import copy
import itertools
from datetime import date, datetime, timedelta

from .family import current_profile

_ref = itertools.count(4821)


def _start_state(today: date) -> dict:
    d = lambda days: (today - timedelta(days=days)).isoformat()  # noqa: E731
    if current_profile() == "daniel":
        return {
            "bills": [
                {"id": 1, "institution": "Tampines Polyclinic", "date": d(12), "description": "Consultation (flu) and medicines",
                 "amount": 14.60, "status": "due", "due_date": (today + timedelta(days=18)).isoformat()},
                {"id": 2, "institution": "Tampines Polyclinic", "date": d(200), "description": "Vaccination",
                 "amount": 9.80, "status": "paid", "paid_on": d(198), "method": "Card", "receipt": "RC-3911"},
            ],
            "refills": [],
            "queue": {},
            "healthier_sg": {"enrolled": False, "clinic": "", "health_plan": "Opens to residents aged 40 and above"},
        }
    return {
        "bills": [
            {"id": 1, "institution": "Bedok Polyclinic", "date": d(1), "description": "Consultation and medicines",
             "amount": 12.40, "status": "due", "due_date": (today + timedelta(days=30)).isoformat()},
            {"id": 2, "institution": "Changi General Hospital", "date": d(20), "description": "Specialist outpatient visit (eye)",
             "amount": 45.80, "status": "due", "due_date": (today + timedelta(days=10)).isoformat()},
            {"id": 3, "institution": "Bedok Polyclinic", "date": d(62), "description": "Consultation and medicines",
             "amount": 8.90, "status": "paid", "paid_on": d(55), "method": "PayNow", "receipt": "RC-4780"},
        ],
        "refills": [],
        "queue": {},
        "healthier_sg": {"enrolled": True, "clinic": "Bedok Polyclinic", "health_plan": "Done on " + d(120)},
    }


_STATE: dict[str, dict] = {}  # one per profile


def state(today: date) -> dict:
    profile = current_profile()
    if profile not in _STATE:
        _STATE[profile] = _start_state(today)
    return _STATE[profile]


def reset() -> None:
    _STATE.clear()


# ---------------------------------------------------------------- bills
def pay_bill(today: date, bill_id: int, method: str) -> dict | None:
    for b in state(today)["bills"]:
        if b["id"] == bill_id:
            if b["status"] == "paid":
                return b
            b.update(status="paid", paid_on=today.isoformat(), method=method, receipt=f"RC-{next(_ref)}")
            return b
    return None


# ---------------------------------------------------------------- refills
def supply_days_left(med_id: int) -> int:
    return [6, 13, 3, 21][med_id % 4]  # made-up, always the same per medicine


def request_refill(today: date, meds: list[str], method: str, address: str, leave_at_door: bool) -> dict:
    ready = today + timedelta(days=3 if method == "delivery" else 2)
    req = {
        "id": next(_ref), "medicines": meds, "method": method, "address": address if method == "delivery" else "",
        "leave_at_door": leave_at_door if method == "delivery" else False,
        "pickup_at": "" if method == "delivery" else "Bedok Polyclinic pharmacy",
        "status": "Being prepared", "ready_by": ready.isoformat(), "requested_on": today.isoformat(),
    }
    state(today)["refills"].insert(0, req)
    return req


# ---------------------------------------------------------------- queue numbers
def register_queue(today: date, appt_id: int, starts_at: datetime) -> dict:
    q = state(today)["queue"]
    if appt_id not in q:
        n = 3000 + (appt_id * 37) % 900
        q[appt_id] = {"queue_no": f"A{n}", "room": f"Consult room {1 + appt_id % 12}",
                      "report_to": "Level 1 registration kiosk", "people_ahead": 4 + appt_id % 6,
                      "registered_at": datetime.combine(today, datetime.min.time()).isoformat()}
    return q[appt_id]


# ---------------------------------------------------------------- health records
def health_records(today: date) -> dict:
    d = lambda days: (today - timedelta(days=days)).isoformat()  # noqa: E731
    if current_profile() == "daniel":
        return {
            "sample_data": True,
            "labs": [
                {"test": "LDL cholesterol", "unit": "mmol/L", "target": "below 3.4", "good_below": 3.4,
                 "results": [{"date": d(740), "value": 3.3}, {"date": d(375), "value": 3.2}, {"date": d(12), "value": 3.0}]},
                {"test": "Blood pressure (top number)", "unit": "mmHg", "target": "below 130", "good_below": 130,
                 "results": [{"date": d(740), "value": 126}, {"date": d(375), "value": 124}, {"date": d(12), "value": 121}]},
            ],
            "immunisations": [
                {"vaccine": "Influenza (flu)", "date": d(200), "where": "Tampines Polyclinic", "next_due": (today + timedelta(days=165)).isoformat()},
                {"vaccine": "Tdap (tetanus, diphtheria, whooping cough)", "date": d(1500), "where": "Tampines Polyclinic", "next_due": ""},
            ],
            "screenings": [{"name": "Health screening (blood test, BMI)", "date": d(375), "result": "Normal", "where": "Tampines Polyclinic"}],
            "radiology": [],
            "discharge": [],
            "medical_certificates": [{"from": d(12), "to": d(11), "issued_by": "Tampines Polyclinic", "ref": "MC-58210"}],
            "drug_allergies": [],
        }
    labs = [
        {"test": "HbA1c (diabetes control)", "unit": "%", "target": "below 7.0", "good_below": 7.0,
         "results": [{"date": d(370), "value": 8.1}, {"date": d(250), "value": 7.6}, {"date": d(130), "value": 7.4}, {"date": d(10), "value": 7.1}]},
        {"test": "LDL cholesterol", "unit": "mmol/L", "target": "below 2.6", "good_below": 2.6,
         "results": [{"date": d(370), "value": 3.4}, {"date": d(250), "value": 3.1}, {"date": d(130), "value": 2.8}, {"date": d(10), "value": 2.5}]},
        {"test": "Kidney function (eGFR)", "unit": "mL/min", "target": "above 60", "good_above": 60,
         "results": [{"date": d(370), "value": 68}, {"date": d(250), "value": 66}, {"date": d(130), "value": 64}, {"date": d(10), "value": 62}]},
        {"test": "Blood pressure (top number)", "unit": "mmHg", "target": "below 140", "good_below": 140,
         "results": [{"date": d(370), "value": 152}, {"date": d(250), "value": 146}, {"date": d(130), "value": 141}, {"date": d(10), "value": 136}]},
    ]
    return {
        "sample_data": True,
        "labs": labs,
        "immunisations": [
            {"vaccine": "Influenza (flu)", "date": d(60), "where": "Bedok Polyclinic", "next_due": (today + timedelta(days=305)).isoformat()},
            {"vaccine": "COVID-19 (updated vaccine)", "date": d(200), "where": "Bedok Polyclinic", "next_due": ""},
            {"vaccine": "Pneumococcal (PCV20)", "date": d(700), "where": "Bedok Polyclinic", "next_due": ""},
        ],
        "screenings": [
            {"name": "Diabetic eye screening", "date": d(20), "result": "No diabetic eye disease seen", "where": "Changi General Hospital"},
            {"name": "Diabetic foot screening", "date": d(130), "result": "Low risk", "where": "Bedok Polyclinic"},
        ],
        "radiology": [{"name": "Chest X-ray", "date": d(420), "result": "No acute findings", "where": "Changi General Hospital"}],
        "discharge": [
            {"where": "Changi General Hospital", "admitted": d(95), "discharged": d(93),
             "reason": "Dizziness and low blood sugar", "summary": "Observed for 2 days. Blood sugar steadied. "
             "Follow up at the polyclinic in 2 weeks. Eat regular meals with diabetes medicine."},
        ],
        "medical_certificates": [{"from": d(95), "to": d(91), "issued_by": "Changi General Hospital", "ref": "MC-20931"}],
        "drug_allergies": [{"drug": "Penicillin", "reaction": "Rash", "recorded": d(900), "where": "Bedok Polyclinic"}],
    }


def chas(today: date) -> dict:
    if current_profile() == "daniel":
        return {
            "sample_data": True, "card": "CHAS Green", "valid_until": date(today.year + 1, 3, 31).isoformat(),
            "holder": "Daniel Tan Wei Ming", "nric": "T****821C", "issued": date(today.year - 1, 4, 1).isoformat(),
            "pioneer_or_merdeka": "Not applicable",
            "note": "Sample only. Real tier and subsidies come from the CHAS card and the clinic bill.",
        }
    return {
        "sample_data": True,
        "card": "CHAS Orange",  # made up for the demo
        "valid_until": date(today.year + 1, 6, 30).isoformat(),
        "holder": "Siti Aminah binte Abdullah", "nric": "S****567A", "issued": date(today.year - 1, 7, 1).isoformat(),
        "pioneer_or_merdeka": "Pioneer Generation",
        "note": "Sample only. Real tier and subsidies come from the CHAS card and the clinic bill.",
    }


def healthier_sg(today: date) -> dict:
    return copy.deepcopy(state(today)["healthier_sg"])
