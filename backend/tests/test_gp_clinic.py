"""The neighbourhood GP: booked through Ask Carekaki, seen in the clinic view, note goes to the family."""
from datetime import datetime, time, timedelta

from sqlmodel import Session, select

from app.db import get_engine
from app.models import Alert, Message, OutboxMessage, Senior, VisitNote
from app.services import gp
from app.services.assistant_rules import find_clinic
from app.services.clock import now

DANIEL = 111


def _weekday_ahead() -> datetime:
    day = now().date() + timedelta(days=1)
    while day.weekday() > 4:
        day += timedelta(days=1)
    return datetime.combine(day, time(0, 0))


def _hour_with_others(day: datetime, others: int) -> datetime:
    for hour in range(8, 17):
        slot = day.replace(hour=hour)
        if gp.other_bookings(slot) == others:
            return slot
    raise AssertionError(f"no slot with {others} other bookings")


def _book(client, when: datetime, location: str = gp.CLINIC) -> int:
    r = client.post("/appointments", json={"title": "Doctor visit", "starts_at": when.isoformat(), "location": location})
    assert r.status_code == 200
    return r.json()["id"]


def test_she_can_ask_for_her_gp_by_name():
    assert find_clinic("Saya nak jumpa doktor di klinik keluarga") == gp.CLINIC
    assert find_clinic("book my GP tomorrow") == gp.CLINIC


def test_gp_is_suggested_when_booking(client):
    names = [c["name"] for c in client.get("/clinics/suggest").json()["suggestions"]]
    assert gp.CLINIC in names


def test_booking_shows_up_in_clinic_view(client):
    when = _hour_with_others(_weekday_ahead(), 0)
    appt_id = _book(client, when)
    day = client.get("/gp/day", params={"day": when.date().isoformat()}).json()
    slot = next(s for s in day["slots"] if s["at"].startswith(when.isoformat()[:13]))
    assert slot["patients"][0]["appointment_id"] == appt_id
    assert slot["patients"][0]["name"] == "Siti Aminah"
    assert slot["patients"][0]["shared"] is True
    assert slot["booked"] == 1 and not slot["full"]


def test_slot_limit_controls_the_crowd(client):
    when = _hour_with_others(_weekday_ahead(), gp.CAPACITY - 1)
    free = client.post("/appointments/check", json={"location": gp.CLINIC, "starts_at": when.isoformat()}).json()
    assert free["available"] is True
    _book(client, when)  # the last place in that hour
    other_family = client.post("/appointments/check", headers={"X-Profile": "daniel"},
                               json={"location": gp.CLINIC, "starts_at": when.isoformat()}).json()
    assert other_family["available"] is False
    assert "fully booked" in other_family["reason"]
    assert other_family["suggestions"]


def test_summary_has_home_data(client):
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    with Session(get_engine()) as s:
        senior = s.exec(select(Senior).where(Senior.name == "Siti Aminah")).first()
        s.add(Message(family_id=senior.family_id, direction="from_senior", original_text="Kepala rasa pening sikit",
                      translated_text="Head feels a bit dizzy", language="ms", category="SYMPTOM"))
        s.commit()
    data = client.get(f"/gp/appointments/{appt_id}").json()
    assert data["shared"] is True
    assert data["medicines"]
    assert data["reported"][0]["english"] == "Head feels a bit dizzy"
    assert set(data["doses_7_days"]) == {"taken", "missed"}


def test_summary_hidden_when_she_stops_sharing(client):
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    with Session(get_engine()) as s:
        senior = s.exec(select(Senior).where(Senior.name == "Siti Aminah")).first()
        senior.share_with_gp = False
        s.add(senior)
        s.commit()
    data = client.get(f"/gp/appointments/{appt_id}").json()
    assert data["shared"] is False
    assert "medicines" not in data


def test_visit_note_reaches_family_and_her(client):
    client.post("/bot/register", json={"chat_id": 222, "name": "Siti"})
    client.post("/bot/register", json={"chat_id": DANIEL, "name": "Daniel", "role": "caregiver"})
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    r = client.post(f"/gp/appointments/{appt_id}/note", json={"text": "Mild flu. Rest 3 days, drink water."})
    assert r.status_code == 200
    with Session(get_engine()) as s:
        assert s.exec(select(VisitNote)).first().text == "Mild flu. Rest 3 days, drink water."
        assert s.exec(select(Alert).where(Alert.kind == "visit_note")).first()
        to_daniel = [o.text for o in s.exec(select(OutboxMessage).where(OutboxMessage.chat_id == DANIEL)).all()]
        assert any("Mild flu" in t for t in to_daniel)
        to_her = s.exec(select(Message).where(Message.direction == "to_senior")).all()
        assert any("Mild flu" in m.translated_text for m in to_her)
    seen = client.get("/gp/day", params={"day": _weekday_ahead().date().isoformat()}).json()
    assert any(p["seen"] for slot in seen["slots"] for p in slot["patients"])


def test_clinic_cannot_open_other_bookings(client):
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0), location="Bedok Polyclinic")
    assert client.get(f"/gp/appointments/{appt_id}").status_code == 404
    assert client.post(f"/gp/appointments/{appt_id}/note", json={"text": "x"}).status_code == 404
