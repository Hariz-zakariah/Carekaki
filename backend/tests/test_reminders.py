"""Reminder timing: late reminders, one message per time slot, 15-minute repeats, one reply closes the slot."""
from datetime import timedelta

from sqlmodel import Session, select

from app.db import get_engine
from app.models import Alert, Medication, Message, ReminderEvent
from app.services import conversation
from app.services.clock import now
from app.services.scheduler import MAX_NUDGES, repeat_every, send_due, send_nudges


def _fresh_slot(session: Session, minutes_ago: int, count: int = 2) -> list[ReminderEvent]:
    """Cancel the seeded reminders, then make `count` reminders due `minutes_ago` at the same time."""
    for event in session.exec(select(ReminderEvent)).all():
        event.status = "cancelled"
        session.add(event)
    meds = session.exec(select(Medication).where(Medication.status == "confirmed")).all()[:count]
    at = now().replace(second=0) - timedelta(minutes=minutes_ago)
    events = [ReminderEvent(family_id=m.family_id, medication_id=m.id, scheduled_at=at) for m in meds]
    session.add_all(events)
    session.commit()
    return events


def _to_senior(session: Session) -> list[Message]:
    return list(session.exec(select(Message).where(Message.direction == "to_senior")).all())


def test_late_reminders_are_not_sent(client):
    with Session(get_engine()) as s:
        events = _fresh_slot(s, minutes_ago=6 * 60)
        before = len(_to_senior(s))
        send_due(s)
        assert len(_to_senior(s)) == before, "a 6-hour-old reminder must not be sent"
        assert all(s.get(ReminderEvent, e.id).status == "missed" for e in events)
        offline = [a for a in s.exec(select(Alert)).all() if "offline" in a.text]
        assert len(offline) == 1, "one alert for the whole slot"


def test_one_message_per_time_slot(client):
    with Session(get_engine()) as s:
        events = _fresh_slot(s, minutes_ago=1, count=3)
        names = [s.get(Medication, e.medication_id).name for e in events]
        before = len(_to_senior(s))
        send_due(s)
        sent = _to_senior(s)[before:]
        assert len(sent) == 1, "three medicines at the same time = one voice note"
        assert all(name in sent[0].original_text for name in names)
        assert all(s.get(ReminderEvent, e.id).status == "sent" for e in events)


def test_repeat_after_interval_then_stop(client):
    with Session(get_engine()) as s:
        events = _fresh_slot(s, minutes_ago=1)
        send_due(s)
        before = len(_to_senior(s))

        send_nudges(s)  # too soon: nothing
        assert len(_to_senior(s)) == before

        for _ in range(MAX_NUDGES + 2):  # wind the clock back past the interval each time
            for e in events:
                item = s.get(ReminderEvent, e.id)
                item.last_sent_at = now() - repeat_every() - timedelta(minutes=1)
                s.add(item)
            s.commit()
            send_nudges(s)
        assert len(_to_senior(s)) == before + MAX_NUDGES, "at most MAX_NUDGES repeats"
        assert "sudah makan ubat" in _to_senior(s)[-1].original_text
        assert all(s.get(ReminderEvent, e.id).nudges == MAX_NUDGES for e in events)


def test_one_yes_closes_the_whole_slot(client):
    with Session(get_engine()) as s:
        ids = [e.id for e in _fresh_slot(s, minutes_ago=1)]
        send_due(s)
    r = client.post("/demo/simulate-reply", json={"text": "Saya dah makan ubat."})  # text and voice share this path
    assert r.json()["classification"]["category"] == "TAKEN"
    with Session(get_engine()) as s:
        assert all(s.get(ReminderEvent, i).status == "taken" for i in ids)
        for i in ids:  # even after the interval, no more repeats
            item = s.get(ReminderEvent, i)
            item.last_sent_at = now() - repeat_every() - timedelta(minutes=1)
            s.add(item)
        s.commit()
        before = len(_to_senior(s))
        send_nudges(s)
        assert len(_to_senior(s)) == before


def _wind_back(session: Session, ids: list[int]) -> None:
    """Pretend the repeat interval has passed for these reminders."""
    for i in ids:
        item = session.get(ReminderEvent, i)
        item.last_sent_at = now() - repeat_every() - timedelta(minutes=1)
        session.add(item)
    session.commit()


def test_unclear_reply_keeps_repeating_and_asks_again(client, monkeypatch):
    said = []  # what the bot says back to her
    real = conversation.queue_for_senior
    monkeypatch.setattr(conversation, "queue_for_senior", lambda *a, **k: said.append(a[2]) or real(*a, **k))
    with Session(get_engine()) as s:
        ids = [e.id for e in _fresh_slot(s, minutes_ago=1)]
        send_due(s)
    for unclear in ("ah", "ok"):  # a silent voice note is heard as "ah"
        r = client.post("/demo/simulate-reply", json={"text": unclear})
        assert r.json()["classification"]["category"] == "OTHER"
        assert '"sudah" atau "belum"' in said[-1], "the bot asks again"
        with Session(get_engine()) as s:
            assert all(s.get(ReminderEvent, i).status == "sent" for i in ids)
            assert all(s.get(ReminderEvent, i).nudges == 0 for i in ids)
    with Session(get_engine()) as s:
        _wind_back(s, ids)
        before = len(_to_senior(s))
        send_nudges(s)
        assert len(_to_senior(s)) == before + 1, "the repeat still runs after an unclear reply"


def test_clear_yes_after_unclear_reply_stops_repeats(client):
    with Session(get_engine()) as s:
        ids = [e.id for e in _fresh_slot(s, minutes_ago=1)]
        send_due(s)
    client.post("/demo/simulate-reply", json={"text": "ah"})
    r = client.post("/demo/simulate-reply", json={"text": "sudah"})
    assert r.json()["classification"]["category"] == "TAKEN"
    with Session(get_engine()) as s:
        assert all(s.get(ReminderEvent, i).status == "taken" for i in ids)
        _wind_back(s, ids)
        before = len(_to_senior(s))
        send_nudges(s)
        assert len(_to_senior(s)) == before, "no repeats after a clear yes"


def test_silent_voice_note_asks_again_instead_of_error(client, monkeypatch):
    """Silence makes Gemini fail or return no words. The bot must ask again, not say "Sorry"."""
    from app.schemas import Transcript
    from app.services import ai, speech

    def failing(*_):
        raise ai.AIError("no speech")

    said = []
    real = conversation.queue_for_senior
    monkeypatch.setattr(conversation, "queue_for_senior", lambda *a, **k: said.append(a[2]) or real(*a, **k))
    with Session(get_engine()) as s:
        ids = [e.id for e in _fresh_slot(s, minutes_ago=1)]
        send_due(s)
    for fake in (failing, lambda *_: Transcript(original="", english="", language="ms")):
        monkeypatch.setattr(speech, "transcribe", fake)
        r = client.post("/messages/from-senior", files={"audio": ("v.ogg", b"\x00" * 10, "audio/ogg")})
        assert r.status_code == 200, r.text
        assert r.json()["classification"]["category"] == "OTHER"
        assert '"sudah" atau "belum"' in said[-1]
    with Session(get_engine()) as s:
        assert all(s.get(ReminderEvent, i).status == "sent" for i in ids), "repeats keep running"
