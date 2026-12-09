"""The bot answers in the language she just used; reminders stay in her chosen language."""
from datetime import timedelta

from sqlmodel import Session, select

from app.db import get_engine
from app.models import Medication, Message, ReminderEvent, Senior
from app.services import conversation
from app.services.clock import now
from app.services.i18n import phrase
from app.services.language import detect_language
from app.services.scheduler import send_due


def test_detect_language():
    assert detect_language("Saya dah makan ubat.", "en") == "ms"
    assert detect_language("I took it already", "ms") == "en"
    assert detect_language("我吃了", "ms") == "zh"
    assert detect_language("சாப்பிட்டேன்", "ms") == "ta"
    assert detect_language("ok", "ms") == "ms", "unsure = her chosen language"


def _capture(monkeypatch) -> list[tuple[str, str]]:
    said = []  # (text, language) of what the bot says back
    real = conversation.queue_for_senior
    monkeypatch.setattr(conversation, "queue_for_senior",
                        lambda s, f, text, lang, **k: said.append((text, lang)) or real(s, f, text, lang, **k))
    return said


def test_english_reply_gets_english_answer(client, monkeypatch):
    said = _capture(monkeypatch)
    client.post("/demo/simulate-reply", json={"text": "I took it already"})
    assert said[-1] == (phrase("ack_taken", "en", who="Nenek", caregiver="Daniel"), "en")


def test_malay_reply_gets_malay_answer(client, monkeypatch):
    said = _capture(monkeypatch)
    client.post("/demo/simulate-reply", json={"text": "Saya dah makan ubat."})
    assert said[-1] == (phrase("ack_taken", "ms", who="Nenek", caregiver="Daniel"), "ms")


def test_reminders_stay_in_chosen_language_after_english_reply(client):
    client.post("/demo/simulate-reply", json={"text": "I took it already"})
    with Session(get_engine()) as s:
        for event in s.exec(select(ReminderEvent)).all():
            event.status = "cancelled"
            s.add(event)
        med = s.exec(select(Medication).where(Medication.status == "confirmed")).first()
        s.add(ReminderEvent(family_id=med.family_id, medication_id=med.id,
                            scheduled_at=now().replace(second=0) - timedelta(minutes=1)))
        s.commit()
        send_due(s)
        last = s.exec(select(Message).where(Message.direction == "to_senior").order_by(Message.id.desc())).first()
        assert last.language == "ms" and "sekarang masa makan ubat" in last.original_text


def test_set_language(client):
    r = client.post("/senior/language", json={"language": "zh"})
    assert r.status_code == 200 and r.json()["welcome"] == phrase("welcome", "zh", who="Nenek")
    with Session(get_engine()) as s:
        assert s.exec(select(Senior)).first().preferred_language == "zh"
    assert client.post("/senior/language", json={"language": "fr"}).status_code == 422
    assert client.post("/senior/language", json={"language": "ms", "chat_id": 999}).status_code == 404
