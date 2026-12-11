"""The demo starts with a believable week: the GP sees doses and what she said, and
the made-up clinic patients never repeat within a day."""
from datetime import date, datetime, timedelta

from app.services.gp import other_patients


def test_gp_sees_her_week_after_a_reset(client):
    when = (datetime.now() + timedelta(days=1)).replace(hour=10, minute=0, second=0, microsecond=0)
    if when.weekday() == 6:  # the clinic is closed on Sunday
        when += timedelta(days=1)
    r = client.post("/appointments", headers={"X-Profile": "grandma"},
                    json={"title": "Doctor visit", "starts_at": when.isoformat(), "location": "Kaki Family Clinic"})
    assert r.status_code < 300, r.text
    summary = client.get(f"/gp/appointments/{r.json()['id']}").json()
    assert summary["doses_7_days"]["missed"] == 2
    assert summary["doses_7_days"]["taken"] > 20
    assert summary["reported"][0]["english"] == "Head feels a bit dizzy"
    assert summary["reported"][0]["original"] == "Kepala rasa pening sikit"


def test_no_patient_twice_in_one_day():
    for offset in range(14):
        day = date(2026, 12, 14) + timedelta(days=offset)
        names = [p["name"] for hour in range(8, 17)
                 for p in other_patients(datetime(day.year, day.month, day.day, hour))]
        assert len(names) == len(set(names)), day


def test_a_name_always_has_the_same_age():
    ages = {}
    for offset in range(30):
        day = date(2026, 12, 1) + timedelta(days=offset)
        for hour in range(8, 17):
            for p in other_patients(datetime(day.year, day.month, day.day, hour)):
                assert ages.setdefault(p["name"], p["age"]) == p["age"]
