from pathlib import Path

SAMPLE = Path(__file__).resolve().parents[2] / "sample-data" / "followup-memo.png"


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["ai_provider"] == "mock"


def test_today_has_seeded_family(client):
    data = client.get("/today").json()
    assert data["senior"]["display_name"] == "Grandma"
    assert data["caregiver"]["name"] == "Daniel"


def test_upload_review_confirm_creates_reminders(client):
    png = SAMPLE.read_bytes() if SAMPLE.exists() else b"\x89PNG\r\n\x1a\nfake"
    r = client.post("/documents/upload", files={"file": ("memo.png", png, "image/png")})
    assert r.status_code == 200, r.text
    doc = r.json()
    assert doc["status"] == "draft"
    changes = {m["name"]: m["change_type"] for m in doc["draft"]["medicines"]}
    assert changes == {"Metformin": "CHANGED", "Aspirin": "STOPPED", "Amlodipine": "SAME", "Atorvastatin": "SAME"}
    metformin = next(m for m in doc["draft"]["medicines"] if m["name"] == "Metformin")
    assert metformin["times"] == ["08:00", "20:00"]

    # Nothing changes until the caregiver confirms.
    before = client.get("/health-summary").json()
    assert any(m["name"] == "Aspirin" for m in before["current_medicines"])

    r = client.post(f"/documents/{doc['id']}/confirm", json={
        "medicines": doc["draft"]["medicines"], "key_points": doc["draft"]["key_points"],
        "next_appointment": doc["draft"]["next_appointment"],
    })
    assert r.status_code == 200, r.text
    assert "Aspirin" in r.json()["stopped"]
    assert "Metformin" in r.json()["changed"]

    summary = client.get("/health-summary").json()
    names = {(m["name"], m["strength"]) for m in summary["current_medicines"]}
    assert ("Metformin", "850mg") in names and ("Metformin", "500mg") not in names
    assert not any(m["name"] == "Aspirin" for m in summary["current_medicines"])
    assert client.get(f"/documents/{doc['id']}").json()["file_url"] is None  # original deleted


def test_confirm_needs_times(client):
    doc = client.post("/documents/upload", files={"file": ("m.png", b"x", "image/png")}).json()
    meds = doc["draft"]["medicines"]
    meds[0]["times"] = []
    r = client.post(f"/documents/{doc['id']}/confirm", json={"medicines": meds})
    assert r.status_code == 422


def test_senior_upload_alerts_caregiver(client):
    client.post("/bot/register", json={"chat_id": 42, "name": "Ah Ma"})
    client.post("/documents/upload", data={"source": "telegram", "uploaded_by": "senior", "chat_id": "42"},
                files={"file": ("p.jpg", b"x", "image/jpeg")})
    alerts = client.get("/today").json()["alerts"]
    assert any(a["kind"] == "new_document" for a in alerts)


def test_reject_wrong_file_type(client):
    r = client.post("/documents/upload", files={"file": ("a.txt", b"hello", "text/plain")})
    assert r.status_code == 415


def test_demo_loop_symptom_alerts_caregiver(client):
    assert client.post("/demo/send-reminder-now").json()["status"] == "sent"
    r = client.post("/demo/simulate-reply", json={"text": "Saya dah makan ubat, tapi kepala rasa pening sikit."})
    assert r.json()["classification"]["category"] == "SYMPTOM"
    alerts = client.get("/today").json()["alerts"]
    assert any(a["kind"] == "symptom" for a in alerts)


def test_emergency_words_always_flagged(client):
    r = client.post("/demo/simulate-reply", json={"text": "Saya sakit dada"})
    assert r.json()["classification"]["emergency"] is True
    assert any(a["emergency"] for a in client.get("/today").json()["alerts"])


def test_taken_updates_reminder(client):
    client.post("/demo/send-reminder-now")
    r = client.post("/demo/simulate-reply", json={"text": "Saya dah makan ubat."})
    assert r.json()["classification"]["category"] == "TAKEN"
    statuses = [e["status"] for e in client.get("/reminders/today").json()]
    assert "taken" in statuses


def test_caregiver_message_is_translated(client):
    r = client.post("/messages/to-senior", json={"text": "I will come home at 7pm."})
    assert r.json()["original_text"] == "Saya balik pukul 7 malam."


def test_clash_and_homage_mock(client):
    clashes = client.get("/calendar/clashes").json()
    assert clashes, "seeded Tuesday 10am review should clash with 9-6 work hours"
    booking = client.post("/homage/book", json={"appointment_id": clashes[0]["appointment"]["id"]}).json()
    assert booking["mocked"] is True
    assert client.get("/calendar/clashes").json() == []


def test_schemes_use_fixed_rules(client):
    results = client.post("/schemes/check", json={}).json()["results"]
    hcg = next(r for r in results if r["id"] == "hcg")
    assert hcg["may_qualify"] is True
    rich = client.post("/schemes/check", json={"household_income_per_person": 99999}).json()["results"]
    assert next(r for r in rich if r["id"] == "hcg")["may_qualify"] is False


def test_refill_request_stops_running_out_alert(client):
    from app.services import hospital_mock

    hospital_mock.reset()  # other tests may have ordered refills already
    meds = client.get("/refills").json()["medicines"]
    low = [m for m in meds if m["can_refill"]]
    assert low and not any(m["requested"] for m in meds)
    names = [m["name"] for m in low]
    r = client.post("/refills", json={"medicines": names, "method": "pickup", "address": "", "leave_at_door": False})
    assert r.status_code == 200
    after = {m["name"]: m for m in client.get("/refills").json()["medicines"]}
    for n in names:
        assert after[n]["requested"] is True
        assert after[n]["can_refill"] is False
