"""Alerts also reach the caregiver's Telegram once they open the bot with ?start=caregiver."""
from datetime import timedelta

from sqlmodel import Session, select

from app.db import get_engine
from app.models import Alert, Caregiver, Medication, Message, OutboxMessage, ReminderEvent, Senior
from app.services.clock import now
from app.services.scheduler import mark_missed, missed_after, send_due

DANIEL = 111


def _people(s: Session) -> tuple[Senior, Caregiver]:
    return s.exec(select(Senior)).first(), s.exec(select(Caregiver)).first()


def _to_daniel(s: Session) -> list[str]:
    return [o.text for o in s.exec(select(OutboxMessage).where(OutboxMessage.chat_id == DANIEL)).all()]


def _link_daniel(client) -> None:
    r = client.post("/bot/register", json={"chat_id": DANIEL, "name": "Daniel", "role": "caregiver"})
    assert r.status_code == 200 and "alerts" in r.json()["welcome"]


def test_start_caregiver_links_alert_chat_without_touching_senior(client):
    client.post("/bot/register", json={"chat_id": 222, "name": "Siti"})
    _link_daniel(client)
    with Session(get_engine()) as s:
        senior, caregiver = _people(s)
        assert caregiver.telegram_chat_id == DANIEL
        assert senior.telegram_chat_id == 222


def test_one_phone_can_switch_roles(client):
    client.post("/bot/register", json={"chat_id": 333, "name": "Test"})
    client.post("/bot/register", json={"chat_id": 333, "name": "Test", "role": "caregiver"})
    with Session(get_engine()) as s:
        senior, caregiver = _people(s)
        assert (senior.telegram_chat_id, caregiver.telegram_chat_id) == (None, 333)
    client.post("/bot/register", json={"chat_id": 333, "name": "Test"})
    with Session(get_engine()) as s:
        senior, caregiver = _people(s)
        assert (senior.telegram_chat_id, caregiver.telegram_chat_id) == (333, None)


def test_emergency_reaches_caregiver_telegram(client):
    _link_daniel(client)
    client.post("/demo/simulate-reply", json={"text": "Saya sakit dada."})
    with Session(get_engine()) as s:
        sent = _to_daniel(s)
        assert any(t.startswith("🚨") and "Possible emergency" in t for t in sent)


def test_no_telegram_message_when_caregiver_not_linked(client):
    client.post("/demo/simulate-reply", json={"text": "Saya sakit dada."})
    with Session(get_engine()) as s:
        assert s.exec(select(Alert).where(Alert.kind == "emergency")).first(), "dashboard still gets it"
        assert not [o for o in s.exec(select(OutboxMessage)).all() if "Possible emergency" in o.text]


def test_missed_dose_reaches_caregiver_telegram(client):
    _link_daniel(client)
    with Session(get_engine()) as s:
        for event in s.exec(select(ReminderEvent)).all():
            event.status = "cancelled"
            s.add(event)
        med = s.exec(select(Medication).where(Medication.status == "confirmed")).first()
        at = now().replace(second=0) - timedelta(minutes=1)
        s.add(ReminderEvent(family_id=med.family_id, medication_id=med.id, scheduled_at=at))
        s.commit()
        send_due(s)
        for event in s.exec(select(ReminderEvent).where(ReminderEvent.status == "sent")).all():
            event.sent_at = now() - missed_after() - timedelta(minutes=1)
            s.add(event)
        s.commit()
        mark_missed(s)
        assert any(t.startswith("💊") and med.name in t for t in _to_daniel(s))


def test_caregiver_chat_is_never_the_seniors_answer(client):
    _link_daniel(client)
    with Session(get_engine()) as s:
        before = len(s.exec(select(Message).where(Message.direction == "from_senior")).all())
    r = client.post("/messages/from-senior", data={"chat_id": str(DANIEL), "text": "sudah"})
    assert r.json() == {"ignored": "caregiver chat"}
    with Session(get_engine()) as s:
        assert len(s.exec(select(Message).where(Message.direction == "from_senior")).all()) == before
        assert any("only receives alerts" in t for t in _to_daniel(s))
