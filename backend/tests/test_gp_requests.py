"""The GP's side of a booking: accept, move or cancel it, mark the patient seen, then send the
visit papers to her, and to her caregiver only if she allows it."""
from datetime import datetime, time, timedelta

from sqlmodel import Session, select

from app.db import get_engine
from app.models import Alert, Message, OutboxMessage, Senior, VisitPaper
from app.services import gp
from app.services.clock import now

DANIEL = 111
SITI = 222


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


def _book(client, when: datetime) -> int:
    r = client.post("/appointments", json={"title": "Doctor visit", "starts_at": when.isoformat(), "location": gp.CLINIC})
    assert r.status_code == 200
    return r.json()["id"]


def _telegram(client):
    client.post("/bot/register", json={"chat_id": SITI, "name": "Siti"})
    client.post("/bot/register", json={"chat_id": DANIEL, "name": "Daniel", "role": "caregiver"})


def _outbox(chat_id: int) -> list[str]:
    with Session(get_engine()) as s:
        return [o.text for o in s.exec(select(OutboxMessage).where(OutboxMessage.chat_id == chat_id)).all()]


def _slot(client, when: datetime) -> dict:
    day = client.get("/gp/day", params={"day": when.date().isoformat()}).json()
    return next(s for s in day["slots"] if s["at"].startswith(when.isoformat()[:13]))


def test_new_gp_booking_waits_for_the_clinic(client):
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    mine = next(a for a in client.get("/appointments/upcoming").json() if a["id"] == appt_id)
    assert mine["clinic_status"] == "requested"
    other = client.post("/appointments", json={"title": "Eye check", "starts_at": _weekday_ahead().replace(hour=9).isoformat(),
                                               "location": "Bedok Polyclinic"}).json()
    assert other["clinic_status"] is None


def test_clinic_lists_every_patient_by_name(client):
    when = _hour_with_others(_weekday_ahead(), 2)
    _book(client, when)
    slot = _slot(client, when)
    assert len(slot["others"]) == 2
    assert all(o["name"] and o["booked_by"] in ("phone", "counter") for o in slot["others"])
    assert slot["booked"] == 3
    empty = _slot(client, _hour_with_others(_weekday_ahead(), 0))
    assert empty["others"] == [] and empty["patients"] == [] and empty["booked"] == 0


def test_accept_tells_her_and_daniel(client):
    _telegram(client)
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    assert client.post(f"/gp/appointments/{appt_id}/accept").json()["status"] == "accepted"
    assert any("accepted" in t for t in _outbox(DANIEL))
    assert _outbox(SITI)  # her message, in her language
    assert _slot(client, _hour_with_others(_weekday_ahead(), 0))["patients"][0]["status"] == "accepted"


def test_move_to_a_free_slot(client):
    _telegram(client)
    when = _hour_with_others(_weekday_ahead(), 0)
    appt_id = _book(client, when)
    free = client.get(f"/gp/appointments/{appt_id}/free-slots").json()["slots"]
    assert free and all(s > when.isoformat() for s in free)
    r = client.post(f"/gp/appointments/{appt_id}/move", json={"starts_at": free[0], "message": "Doctor is late today"})
    assert r.status_code == 200 and r.json()["status"] == "moved"
    mine = next(a for a in client.get("/appointments/upcoming").json() if a["id"] == appt_id)
    assert mine["starts_at"].startswith(free[0][:16])
    assert mine["clinic_message"] == "Doctor is late today"
    assert any("moved" in t for t in _outbox(DANIEL))


def test_cannot_move_into_a_full_slot(client):
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    full = _hour_with_others(_weekday_ahead(), gp.CAPACITY - 1)
    _book(client, full)  # takes the last place
    r = client.post(f"/gp/appointments/{appt_id}/move", json={"starts_at": full.isoformat()})
    assert r.status_code == 409


def test_cancel_frees_the_place_and_says_why(client):
    _telegram(client)
    when = _hour_with_others(_weekday_ahead(), 0)
    appt_id = _book(client, when)
    r = client.post(f"/gp/appointments/{appt_id}/cancel", json={"reason": "Dr Lim is on leave"})
    assert r.json()["status"] == "cancelled"
    assert _slot(client, when)["booked"] == 0
    assert any("Dr Lim is on leave" in t for t in _outbox(DANIEL))
    mine = next(a for a in client.get("/appointments/upcoming").json() if a["id"] == appt_id)
    assert mine["clinic_status"] == "cancelled"


def test_seen_then_papers_go_to_her_and_daniel(client):
    _telegram(client)
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    client.post(f"/gp/appointments/{appt_id}/accept")
    assert client.post(f"/gp/appointments/{appt_id}/seen").json()["status"] == "seen"
    summary = client.get(f"/gp/appointments/{appt_id}").json()
    assert summary["caregiver"] == "Daniel"
    assert summary["papers_to_caregiver"] is True
    up = client.post(f"/gp/appointments/{appt_id}/papers", data={"kind": "MC"},
                     files={"file": ("mc.pdf", b"%PDF-1.4 demo", "application/pdf")})
    assert up.status_code == 200
    r = client.post(f"/gp/appointments/{appt_id}/note", json={"text": "Mild flu. Rest 3 days."})
    assert set(r.json()["sent_to"]) == {"patient", "caregiver"}
    assert any("MC" in t for t in _outbox(DANIEL))
    visits = client.get("/visits").json()
    assert visits[0]["text"] == "Mild flu. Rest 3 days."
    assert visits[0]["papers"][0]["kind"] == "MC"
    file = client.get(visits[0]["papers"][0]["url"])
    assert file.status_code == 200 and file.content.startswith(b"%PDF")


def test_papers_stay_with_her_when_she_says_no(client):
    _telegram(client)
    client.post("/senior/sharing", json={"share_papers_with_caregiver": False})
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    client.post(f"/gp/appointments/{appt_id}/seen")
    assert client.get(f"/gp/appointments/{appt_id}").json()["papers_to_caregiver"] is False
    client.post(f"/gp/appointments/{appt_id}/papers", data={"kind": "MC"},
                files={"file": ("mc.pdf", b"%PDF-1.4 demo", "application/pdf")})
    r = client.post(f"/gp/appointments/{appt_id}/note", json={"text": "Rest 3 days."})
    assert r.json()["sent_to"] == ["patient"]
    assert not any("MC" in t for t in _outbox(DANIEL))
    # She sees her papers. Daniel, looking at her account, does not.
    assert client.get("/visits").json()[0]["papers"]
    as_daniel = client.get("/visits", headers={"X-Viewer": "daniel"}).json()[0]
    assert as_daniel["papers"] == [] and as_daniel["papers_private"] == 1


def test_sharing_switches_round_trip(client):
    assert client.get("/senior/sharing").json() == {"share_with_gp": True, "share_papers_with_caregiver": True}
    client.post("/senior/sharing", json={"share_with_gp": False})
    with Session(get_engine()) as s:
        assert s.exec(select(Senior).where(Senior.name == "Siti Aminah")).first().share_with_gp is False


def test_only_a_caregiver_shows_when_there_is_one(client):
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    from app.models import Caregiver
    with Session(get_engine()) as s:
        for c in s.exec(select(Caregiver)).all():
            s.delete(c)
        s.commit()
    assert client.get(f"/gp/appointments/{appt_id}").json()["caregiver"] is None


def test_unknown_paper_type_is_refused(client):
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    r = client.post(f"/gp/appointments/{appt_id}/papers", data={"kind": "MC"},
                    files={"file": ("x.exe", b"MZ", "application/octet-stream")})
    assert r.status_code == 415
    with Session(get_engine()) as s:
        assert not s.exec(select(VisitPaper)).all()
        assert not s.exec(select(Alert).where(Alert.kind == "visit_note")).all()
        assert not s.exec(select(Message).where(Message.direction == "to_senior")).all()


def test_her_own_new_time_goes_back_to_the_clinic(client):
    appt_id = _book(client, _hour_with_others(_weekday_ahead(), 0))
    client.post(f"/gp/appointments/{appt_id}/accept")
    later = _hour_with_others(_weekday_ahead() + timedelta(days=7), 0)
    r = client.patch(f"/appointments/{appt_id}", json={"starts_at": later.isoformat()})
    assert r.json()["ok"] is True
    assert r.json()["appointment"]["clinic_status"] == "requested"
