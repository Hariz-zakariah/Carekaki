"""Fewer AI calls: clear yes/no = none; English = 1 (classify); Malay etc. = 1 (translate + classify)."""
import pytest

from app.schemas import ReplyClassification
from app.services import ai
from app.services.quick_reply import quick_answer


@pytest.mark.parametrize("text, category", [
    ("Saya dah makan ubat.", "TAKEN"), ("sudah", "TAKEN"), ("Ya", "TAKEN"), ("I took it already", "TAKEN"),
    ("我吃了", "TAKEN"), ("சாப்பிட்டேன்", "TAKEN"),
    ("belum", "NOT_TAKEN"), ("Belum makan lagi.", "NOT_TAKEN"), ("not yet", "NOT_TAKEN"), ("还没吃", "NOT_TAKEN"),
])
def test_clear_replies_need_no_ai(text, category):
    assert quick_answer(text)[0].category == category


@pytest.mark.parametrize("text", [
    "Saya dah makan ubat, tapi kepala rasa pening sikit.",  # symptom too: the AI must read it
    "sakit dada", "ok", "ah", "", "bila nak makan?",
])
def test_anything_else_goes_to_the_ai(text):
    assert quick_answer(text) is None


def _count(monkeypatch) -> dict:
    calls = {"understand": 0, "classify": 0, "translate": 0}

    def fake_understand(original, lang):
        calls["understand"] += 1
        return "My head feels a bit dizzy.", ReplyClassification(category="SYMPTOM")

    def fake_classify(original, english):
        calls["classify"] += 1
        return ReplyClassification(category="OTHER")

    def fake_translate(text, lang):
        calls["translate"] += 1
        return text

    monkeypatch.setattr(ai, "understand_reply", fake_understand)
    monkeypatch.setattr(ai, "classify_reply", fake_classify)
    monkeypatch.setattr(ai, "translate", fake_translate)
    return calls


def test_clear_malay_reply_makes_no_ai_call(client, monkeypatch):
    calls = _count(monkeypatch)
    r = client.post("/demo/simulate-reply", json={"text": "Saya dah makan ubat"})
    assert r.json()["classification"]["category"] == "TAKEN"
    assert r.json()["message"]["translated_text"] == "I have taken my medicine."
    assert calls == {"understand": 0, "classify": 0, "translate": 0}


def test_other_malay_reply_makes_one_ai_call(client, monkeypatch):
    calls = _count(monkeypatch)
    r = client.post("/demo/simulate-reply", json={"text": "Kepala rasa pening sikit"})
    assert r.json()["classification"]["category"] == "SYMPTOM"
    assert calls == {"understand": 1, "classify": 0, "translate": 0}


def test_english_reply_makes_one_ai_call(client, monkeypatch):
    calls = _count(monkeypatch)
    client.post("/demo/simulate-reply", json={"text": "my knee hurts when I walk"})
    assert calls == {"understand": 0, "classify": 1, "translate": 0}


def test_emergency_backstop_still_works_on_quick_path(client, monkeypatch):
    _count(monkeypatch)
    monkeypatch.setattr(ai, "understand_reply", lambda o, l: ("I fainted", ReplyClassification(category="OTHER")))
    r = client.post("/demo/simulate-reply", json={"text": "Saya pengsan tadi"})
    assert r.json()["classification"]["emergency"] is True
