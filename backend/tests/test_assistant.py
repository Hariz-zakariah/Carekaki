from datetime import date, datetime, timedelta

from app.services.assistant_rules import check_slot, rules_parse

TUE = date(2026, 12, 8)


def test_rules_read_english_and_malay():
    r = rules_parse("I want to book a doctor at Bedok tomorrow 10am", TUE)
    assert r == {"intent": "book", "clinic": "Bedok Polyclinic", "date": "2026-12-09", "time": "10:00", "answer": ""}
    r = rules_parse("Saya nak jumpa doktor di Tampines hari Jumaat pukul 3 petang", TUE)
    assert (r["intent"], r["clinic"], r["date"], r["time"]) == ("book", "Tampines Polyclinic", "2026-12-11", "15:00")
    assert rules_parse("ya boleh", TUE)["answer"] == "yes"
    assert rules_parse("tak nak", TUE)["answer"] == "no"
    assert rules_parse("confirm my new medicine times", TUE)["intent"] == "confirm_meds"


def test_slot_clash_suggests_other_times():
    now = datetime(2026, 12, 8, 6, 0)
    booked = [(datetime(2026, 12, 11, 10), datetime(2026, 12, 11, 11), "Eye check")]
    res = check_slot("Bedok Polyclinic", datetime(2026, 12, 11, 10), booked, now)
    assert not res["available"] and "Eye check" in res["reason"]
    assert len(res["suggestions"]) == 3 and "2026-12-11T10:00" not in res["suggestions"]


def test_slot_closed_on_sunday():
    res = check_slot("Bedok Polyclinic", datetime(2026, 12, 13, 10), [], datetime(2026, 12, 8, 6))
    assert not res["available"] and "closed" in res["reason"]
    assert all(datetime.fromisoformat(s).weekday() != 6 for s in res["suggestions"])


def test_parse_endpoint_uses_rules_in_mock_mode(client):
    res = client.post("/assistant/parse", json={"text": "book Bedok tomorrow 10am"}).json()
    assert res["intent"] == "book" and res["clinic"] == "Bedok Polyclinic" and res["source"] == "rules"
    assert client.post("/assistant/parse", json={"text": "  "}).status_code == 422


def test_check_endpoint_sees_existing_appointments(client):
    when = (datetime.now() + timedelta(days=3)).replace(hour=10, minute=0, second=0, microsecond=0)
    client.post("/appointments", json={"title": "Eye check", "starts_at": when.isoformat(timespec="minutes")})
    res = client.post("/appointments/check", json={"location": "Bedok Polyclinic", "starts_at": when.isoformat(timespec="minutes")}).json()
    assert res["available"] is False and res["suggestions"]


def test_new_intents_route_correctly():
    from app.services.assistant_rules import detect_intent

    assert detect_intent("move my appointment to Friday") == "reschedule"
    assert detect_intent("cancel my appointment") == "cancel_appt"
    assert detect_intent("pay my bill") == "pay"
    assert detect_intent("ubat saya dah habis") == "refill"
    assert detect_intent("show my cholesterol") == "labs"


def test_bills_pay_and_refill(client):
    bills = client.get("/bills").json()
    due = [b for b in bills["bills"] if b["status"] == "due"]
    paid = client.post(f"/bills/{due[0]['id']}/pay", json={"method": "PayNow"}).json()
    assert paid["status"] == "paid" and paid["receipt"]
    assert client.get("/bills").json()["total_due"] < bills["total_due"]

    meds = client.get("/refills").json()["medicines"]
    assert client.post("/refills", json={"medicines": [meds[0]["name"]], "method": "delivery"}).status_code == 422
    req = client.post("/refills", json={"medicines": [meds[0]["name"]], "method": "delivery", "address": "Blk 1 Bedok"}).json()
    assert req["status"] == "Being prepared"


def test_queue_reschedule_cancel(client):
    soon = (datetime.now() + timedelta(days=1)).replace(hour=10, minute=0, second=0, microsecond=0)
    appt = client.post("/appointments", json={"title": "Check-up", "starts_at": soon.isoformat(timespec="minutes"),
                                              "location": "Bedok Polyclinic"}).json()
    q = client.post(f"/appointments/{appt['id']}/register").json()
    assert q["queue_no"].startswith("A")
    res = client.patch(f"/appointments/{appt['id']}", json={"starts_at": "2020-01-01T10:00"}).json()
    assert res["ok"] is False and res["suggestions"]
    assert client.delete(f"/appointments/{appt['id']}").json()["ok"] is True
    assert client.get("/health-records").json()["labs"]
