"""Every AI model call goes through this one module.

Provider is chosen with AI_PROVIDER in .env:
  gemini - Google Gemini API (free tier) via the official `google-genai` SDK
  mock   - fixed sample answers, no key needed (used in tests and when no key is set)

Safety: the model only COPIES from documents, classifies replies and translates.
It never sets doses or diagnoses. Every JSON answer is validated with Pydantic.
"""
from __future__ import annotations

import hashlib
import json
import logging
import re
import time
from datetime import timedelta
from functools import lru_cache
from typing import Callable

from pydantic import ValidationError

from ..config import BACKEND_DIR, get_settings
from ..schemas import AssistantParse, Extraction, ReplyClassification, ReplyUnderstanding, Transcript
from .clock import now
from .i18n import LANG_NAMES

log = logging.getLogger("carekaki.ai")
CACHE_DIR = BACKEND_DIR / "demo_cache"


class AIError(RuntimeError):
    pass


# ---------------------------------------------------------------- prompts
EXTRACT_PROMPT = """You read Singapore medical documents (prescriptions, discharge summaries,
doctor's memos, medicine labels) for a family caregiver.

Rules:
- COPY what the document says. Never interpret, recommend, correct or fill gaps.
- Copy dose and frequency text exactly as written (for example "1 tab", "BD").
- If a field is unclear or unreadable, leave it "" and add the field name to
  unreadable_fields. Never guess.
- For each medicine, put the exact text it came from in source_quote.
- change_type, compared with the CURRENT MEDICINE LIST below:
  NEW = not in the list; CHANGED = same medicine, different strength, dose or frequency;
  STOPPED = the document says to stop it; SAME = unchanged.
- key_points: conditions or diagnoses, allergies, warnings (foods or activities to avoid),
  tests to do before the next visit. Each with its source_quote.
- next_appointment: YYYY-MM-DDTHH:MM only if the document states a date, otherwise "".
- summary_en: one or two plain English sentences for a busy family member.
- unreadable: true if the whole document cannot be read.

CURRENT MEDICINE LIST:
{current}

Return ONLY JSON that matches this JSON Schema:
{schema}
"""

CLASSIFY_PROMPT = """An elderly person in Singapore replied to a medicine reminder.
Classify the reply into one category:
TAKEN (took the medicine), NOT_TAKEN (did not, will not, or forgot),
SYMPTOM (mentions feeling unwell, pain, dizziness, a fall or any health complaint),
QUESTION (asks something), OTHER.
If the reply mentions taking the medicine AND a symptom, choose SYMPTOM.
emergency = true if it suggests chest pain, trouble breathing, a fall with injury,
fainting, stroke signs or sudden confusion.
Never diagnose. summary_en: one short, neutral English sentence of what they said.

Reply (original): {original}
Reply (English): {english}

Return ONLY JSON that matches this JSON Schema:
{schema}
"""

UNDERSTAND_PROMPT = """An elderly person in Singapore replied to a medicine reminder, in {lang}.
1. english: translate the reply into plain English. Keep medicine names and numbers unchanged.
2. category: TAKEN (took the medicine), NOT_TAKEN (did not, will not, or forgot),
SYMPTOM (mentions feeling unwell, pain, dizziness, a fall or any health complaint),
QUESTION (asks something), OTHER.
If the reply mentions taking the medicine AND a symptom, choose SYMPTOM.
3. emergency = true if it suggests chest pain, trouble breathing, a fall with injury,
fainting, stroke signs or sudden confusion.
Never diagnose. summary_en: one short, neutral English sentence of what they said.

Reply: {original}

Return ONLY JSON that matches this JSON Schema:
{schema}
"""

TRANSLATE_PROMPT = """Translate the text below into {lang}.
Use simple, warm, everyday words for an elderly person in Singapore.
Keep medicine names, numbers and times unchanged. Return only the translation.

{text}"""

PLAIN_PROMPT = """Rewrite the text below in plain, friendly English that a busy caregiver can
act on. Use short numbered steps. Do not add any facts, amounts or promises that are not
in the text.

{text}"""

TRANSCRIBE_PROMPT = """Transcribe this voice note from an elderly person in Singapore. They may
speak Mandarin, Malay, Tamil, English or a mix. Then translate it into English.
Return ONLY JSON: {"original": "<exact transcription>", "english": "<English translation>",
"language": "zh" or "ms" or "ta" or "en"}"""

# ------------------------------------------------- emergency backstop (rules, not AI)
_EMERGENCY = re.compile(
    r"chest pain|can'?t breathe|cannot breathe|breathless|fell down|i fell|fainted|unconscious|"
    r"stroke|slurred|胸口痛|胸痛|喘不过气|呼吸困难|跌倒|摔倒|晕倒|昏倒|"
    r"sakit dada|sesak nafas|jatuh|pengsan|நெஞ்சு வலி|மூச்சு விட முடிய|விழுந்து|மயக்கம்",
    re.IGNORECASE,
)


def is_emergency(*texts: str) -> bool:
    return any(_EMERGENCY.search(t or "") for t in texts)


# ---------------------------------------------------------------- plumbing
@lru_cache
def _gemini_client():
    from google import genai  # imported lazily so mock mode needs no network

    return genai.Client(api_key=get_settings().gemini_api_key)


_minimal_thinking_ok = True  # set to False if the chosen model rejects thinking_level


def _gemini(parts: list, json_mode: bool, fast: bool = False) -> str:
    """fast=True: minimal thinking, for short tasks like sorting a reply (about 3s instead of 5-7s).
    Reading documents keeps full thinking."""
    global _minimal_thinking_ok
    from google.genai import types

    def config(minimal: bool):
        extra = {"thinking_config": types.ThinkingConfig(thinking_level="minimal")} if minimal else {}
        mime = {"response_mime_type": "application/json"} if json_mode else {}
        return types.GenerateContentConfig(**mime, **extra) if (mime or extra) else None

    model = get_settings().gemini_model
    if fast and _minimal_thinking_ok:
        try:
            return _gemini_client().models.generate_content(model=model, contents=parts, config=config(True)).text or ""
        except Exception as err:  # noqa: BLE001 - older models reject thinking_level with a 400
            if "INVALID_ARGUMENT" not in str(err):
                raise
            log.warning("model %s rejects minimal thinking; using its default from now on", model)
            _minimal_thinking_ok = False
    return _gemini_client().models.generate_content(model=model, contents=parts, config=config(False)).text or ""


def _blob(data: bytes, mime: str):
    from google.genai import types

    return types.Part.from_bytes(data=data, mime_type=mime)


def _is_retryable(err: Exception) -> bool:
    code = getattr(err, "code", None) or getattr(err, "status_code", None)
    text = str(err)
    return code in (429, 500, 503) or "RESOURCE_EXHAUSTED" in text or "UNAVAILABLE" in text


def _call(label: str, fn: Callable[[], str], attempts: int = 4) -> str:
    """Retry with exponential backoff on quota / overload errors, and log every call."""
    delay = 2.0
    for attempt in range(1, attempts + 1):
        started = time.monotonic()
        try:
            out = fn()
            log.info("ai %s ok (attempt %d, %.1fs)", label, attempt, time.monotonic() - started)
            return out
        except Exception as err:  # noqa: BLE001 - SDK raises several error types
            if attempt < attempts and _is_retryable(err):
                log.warning("ai %s quota/overload, retry in %.0fs: %s", label, delay, err)
                time.sleep(delay)
                delay *= 2
                continue
            log.error("ai %s failed: %s", label, err)
            raise AIError(f"AI call '{label}' failed: {err}") from err
    raise AIError(f"AI call '{label}' failed")


def _cached(kind: str, key_parts: list, produce: Callable[[], str]) -> str:
    """DEMO_CACHE=on: replay a saved answer if we have one, otherwise call and save it."""
    if not get_settings().demo_cache:
        return produce()
    digest = hashlib.sha256(kind.encode())
    for part in key_parts:
        digest.update(part if isinstance(part, bytes) else str(part).encode("utf-8"))
    path = CACHE_DIR / f"{kind}-{digest.hexdigest()[:16]}.txt"
    if path.exists():
        log.info("ai %s served from demo cache", kind)
        return path.read_text(encoding="utf-8")
    out = produce()
    CACHE_DIR.mkdir(exist_ok=True)
    path.write_text(out, encoding="utf-8")
    return out


def _strip_fences(raw: str) -> str:
    raw = raw.strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```[a-zA-Z]*\s*|\s*```$", "", raw)
    return raw


def _provider() -> str:
    return get_settings().effective_ai_provider


# ---------------------------------------------------------------- public API
def extract_document(data: bytes, mime: str, current_meds: list[dict]) -> Extraction:
    if _provider() == "mock":
        return _mock_extraction()
    current = "\n".join(
        f"- {m['name']} {m.get('strength', '')} | {m.get('dose_text', '')} | {m.get('frequency', '')}"
        for m in current_meds
    ) or "(none)"
    prompt = EXTRACT_PROMPT.format(current=current, schema=json.dumps(Extraction.model_json_schema()))
    raw = _cached("extract", [data, current], lambda: _call("extract", lambda: _gemini([_blob(data, mime), prompt], True)))
    try:
        return Extraction.model_validate_json(_strip_fences(raw))
    except ValidationError as err:
        raise AIError(f"AI returned data in the wrong shape: {err}") from err


def classify_reply(original: str, english: str) -> ReplyClassification:
    if not original.strip():  # no words heard (silent voice note): unclear, no AI call needed
        return ReplyClassification(category="OTHER", summary_en=english)
    if _provider() == "mock":
        result = _mock_classify(f"{original} {english}")
    else:
        prompt = CLASSIFY_PROMPT.format(
            original=original, english=english, schema=json.dumps(ReplyClassification.model_json_schema())
        )
        raw = _cached("classify", [original, english], lambda: _call("classify", lambda: _gemini([prompt], True, fast=True)))
        try:
            result = ReplyClassification.model_validate_json(_strip_fences(raw))
        except ValidationError:
            result = ReplyClassification(category="OTHER", summary_en=english)
    # Safety backstop: fixed rules can only ADD an emergency flag, never remove one.
    if is_emergency(original, english):
        result.emergency = True
        result.category = "SYMPTOM"
    return result


def understand_reply(original: str, lang: str) -> tuple[str, ReplyClassification]:
    """Translate a typed non-English reply AND classify it in one AI call (was two calls).
    Returns (english, classification). Falls back to the two separate calls if the answer is malformed."""
    if _provider() == "mock":
        english = translate(original, "en")
        return english, classify_reply(original, english)
    prompt = UNDERSTAND_PROMPT.format(lang=LANG_NAMES.get(lang, lang), original=original,
                                      schema=json.dumps(ReplyUnderstanding.model_json_schema()))
    raw = _cached("understand", [original, lang], lambda: _call("understand", lambda: _gemini([prompt], True, fast=True)))
    try:
        both = ReplyUnderstanding.model_validate_json(_strip_fences(raw))
    except ValidationError:
        english = translate(original, "en")
        return english, classify_reply(original, english)
    result = ReplyClassification(category=both.category, emergency=both.emergency, summary_en=both.summary_en)
    if is_emergency(original, both.english):  # same safety backstop as classify_reply
        result.emergency, result.category = True, "SYMPTOM"
    return both.english, result


def translate(text: str, target_lang: str) -> str:
    if not text.strip():
        return text
    if _provider() == "mock":
        return _MOCK_TRANSLATIONS.get((text.strip(), target_lang), f"[{target_lang}] {text}")
    prompt = TRANSLATE_PROMPT.format(lang=LANG_NAMES.get(target_lang, target_lang), text=text)
    return _cached("translate", [text, target_lang], lambda: _call("translate", lambda: _gemini([prompt], False, fast=True))).strip()


UI_TRANSLATE_PROMPT = """You translate the words on the screens of Carekaki, a health app for elderly
people in Singapore, into {lang}.

Rules:
- Translate each item in the JSON list below. Return ONLY a JSON list of strings, same length, same order.
- Use simple, warm, everyday words an elderly person understands. Keep it short, like app buttons.
- Keep unchanged: people's names, medicine names and strengths (e.g. "Metformin 500mg"), clinic and
  hospital names, NRICs, phone numbers, emails, prices, dates, times, and the words Carekaki, Singpass,
  Myinfo, CHAS, PayNow, Telegram, Face ID, AI.
- Keep any {{placeholders}}, punctuation and emojis.
- If an item is already in {lang} or has nothing to translate, return it unchanged.

Items:
{items}
"""


# Languages the app's screens can be shown in (separate from the bot's reminder languages).
UI_LANG_NAMES = {
    "zh": "Mandarin Chinese (Simplified characters, as used in Singapore)",
    "ms": "Malay (as used in Singapore)",
    "ta": "Tamil (as used in Singapore)",
    "hi": "Hindi",
    "bn": "Bengali",
    "id": "Bahasa Indonesia",
    "tl": "Filipino (Tagalog)",
    "my": "Burmese (Myanmar script)",
    "yue": "written Cantonese, using Simplified Chinese characters as read in Singapore",
}


def translate_ui(texts: list[str], target_lang: str) -> list[str]:
    """Translate many short screen texts in one call. Falls back to the originals on any problem."""
    if target_lang == "en" or not texts or _provider() == "mock":
        return list(texts)
    prompt = UI_TRANSLATE_PROMPT.format(lang=UI_LANG_NAMES.get(target_lang, target_lang), items=json.dumps(texts, ensure_ascii=False))
    raw = _cached("ui", [target_lang, *texts], lambda: _call("translate_ui", lambda: _gemini([prompt], True, fast=True), attempts=2))
    try:
        out = json.loads(_strip_fences(raw))
    except json.JSONDecodeError:
        return list(texts)
    if not isinstance(out, list) or len(out) != len(texts):
        return list(texts)
    return [o if isinstance(o, str) and o.strip() else t for o, t in zip(out, texts)]


def plain_language(text: str) -> str:
    if _provider() == "mock":
        return text
    prompt = PLAIN_PROMPT.format(text=text)
    return _cached("plain", [text], lambda: _call("plain", lambda: _gemini([prompt], False))).strip()


def transcribe_and_translate(audio: bytes, mime: str) -> Transcript:
    if _provider() == "mock":
        return Transcript(original="Saya dah makan ubat, tapi kepala rasa pening sikit.", english="I have taken my medicine, but my head feels a bit dizzy.", language="ms")
    raw = _cached("transcribe", [audio], lambda: _call("transcribe", lambda: _gemini([_blob(audio, mime), TRANSCRIBE_PROMPT], True, fast=True)))
    try:
        return Transcript.model_validate_json(_strip_fences(raw))
    except ValidationError as err:
        raise AIError(f"AI returned data in the wrong shape: {err}") from err


ASSISTANT_PROMPT = """You are the request reader for Carekaki, a health app for elderly people in
Singapore. People speak English, Malay, Mandarin, Tamil, Singlish or a mix.
Read what they said and fill in the JSON. Do not answer them and do not give medical advice.

intent, one of:
  book          - wants to see a doctor or book a NEW clinic or hospital visit
  reschedule    - wants to move an existing appointment to another day or time
  cancel_appt   - wants to cancel an existing appointment
  queue         - wants a queue number / to register for today's appointment
  pay           - wants to see or pay medical bills
  refill        - wants more medicine, a medicine refill or delivery
  labs          - asks about test results (cholesterol, HbA1c, blood sugar, kidney, blood pressure)
  chas          - about their CHAS card, Healthier SG, Pioneer or Merdeka Generation
  confirm_meds  - wants to check or approve new medicine reminder times
  medicine      - asks about their medicines or what to take next
  family        - about family or caregiver access to their health info
  schemes       - about government support, subsidies or money help
  summary       - wants their health summary, records or history
  chat          - wants to send a message to family
  unknown       - anything else
clinic: one of {clinics}, or "" if none was named. Match loosely ("Bedok" = "Bedok Polyclinic").
date: YYYY-MM-DD if a day was said, else "". Today is {today} ({weekday}).
time: HH:MM in 24-hour time if a time was said, else "". "Morning" = 09:00, "afternoon" = 14:00.
answer: "yes" if they agree or confirm, "no" if they refuse or cancel, else "".
The app just asked them about: {expecting}. Use that to read short replies
(for example "3pm" answers a question about when; "ok" answers a yes/no question).

What they said: {text}

Return ONLY JSON that matches this JSON Schema:
{schema}
"""


def parse_request(text: str, expecting: str = "") -> AssistantParse:
    """Read an Ask Carekaki request. Raises AIError if Gemini fails; mock mode uses rules."""
    from .assistant_rules import CLINICS, rules_parse

    today = now().date()
    if _provider() == "mock":
        return AssistantParse.model_validate(rules_parse(text, today))
    prompt = ASSISTANT_PROMPT.format(
        clinics=", ".join(CLINICS), today=today.isoformat(), weekday=today.strftime("%A"),
        expecting=expecting or "nothing yet", text=text,
        schema=json.dumps(AssistantParse.model_json_schema()),
    )
    raw = _cached("assistant", [text, expecting, today], lambda: _call("assistant", lambda: _gemini([prompt], True), attempts=2))
    try:
        return AssistantParse.model_validate_json(_strip_fences(raw))
    except ValidationError as err:
        raise AIError(f"AI returned data in the wrong shape: {err}") from err


# ---------------------------------------------------------------- mock provider
_MOCK_TRANSLATIONS = {
    ("Saya dah makan ubat, tapi kepala rasa pening sikit.", "en"): "I have taken my medicine, but my head feels a bit dizzy.",
    ("Saya dah makan ubat.", "en"): "I have taken my medicine.",
    ("Belum makan lagi.", "en"): "I have not taken it yet.",
    ("Ma, I will come home at 7pm. Rest first, OK?", "ms"): "Mak, saya balik pukul 7 malam. Rehat dulu, ya?",
    ("I will come home at 7pm.", "ms"): "Saya balik pukul 7 malam.",
    ("我吃了。", "en"): "I have taken it.",
    ("我吃了", "en"): "I have taken it.",
    ("我吃了，但是头有点晕。", "en"): "I took it, but I feel a bit dizzy.",
    ("还没吃。", "en"): "I have not taken it yet.",
    ("Ma, I will come home at 7pm. Rest first, OK?", "zh"): "妈，我晚上七点回家。你先休息，好吗？",
    ("I will come home at 7pm.", "zh"): "我晚上七点回家。",
}


def _mock_classify(text: str) -> ReplyClassification:
    t = text.lower()
    if re.search(r"dizzy|pain|unwell|sick|headache|vomit|晕|痛|不舒服|sakit|pening|வலி|தலைசுற்ற", t):
        cat = "SYMPTOM"
    elif re.search(r"not yet|haven'?t|forgot|didn'?t|还没|没吃|忘了|belum|tak makan|இல்லை", t):
        cat = "NOT_TAKEN"
    elif re.search(r"\?|？|what|why|when|how|bila|kenapa", t):
        cat = "QUESTION"
    elif re.search(r"taken|took|done|yes|吃了|好了|sudah|dah makan|சாப்பிட்டேன்", t):
        cat = "TAKEN"
    else:
        cat = "OTHER"
    return ReplyClassification(category=cat, summary_en=text.strip()[:200])


def _mock_extraction() -> Extraction:
    """Matches sample-data/followup-memo.png, so the demo works with no API key."""
    review = (now() + timedelta(days=28)).replace(hour=10, minute=0, second=0)
    return Extraction.model_validate(
        {
            "doc_type": "doctor's memo",
            "summary_en": "Metformin goes up to 850mg twice a day and Aspirin is stopped. "
            "Do an HbA1c blood test before the next review.",
            "medicines": [
                {"name": "Metformin", "strength": "850mg", "dose_text": "1 tab", "frequency": "BD",
                 "food": "with meals", "change_type": "CHANGED",
                 "source_quote": "INCREASE Metformin to 850mg 1 tab BD with meals"},
                {"name": "Aspirin", "strength": "100mg", "dose_text": "1 tab", "frequency": "OM",
                 "food": "after food", "change_type": "STOPPED",
                 "source_quote": "STOP Aspirin 100mg"},
                {"name": "Amlodipine", "strength": "5mg", "dose_text": "1 tab", "frequency": "OM",
                 "food": "after food", "change_type": "SAME",
                 "source_quote": "Continue Amlodipine 5mg 1 tab OM"},
                {"name": "Atorvastatin", "strength": "20mg", "dose_text": "1 tab", "frequency": "ON",
                 "food": "", "change_type": "SAME",
                 "source_quote": "Continue Atorvastatin 20mg 1 tab ON"},
            ],
            "key_points": [
                {"kind": "test", "text": "HbA1c blood test before next review",
                 "source_quote": "HbA1c blood test 1 week before next review"},
                {"kind": "warning", "text": "Report any stomach upset after the Metformin change",
                 "source_quote": "Inform clinic if persistent stomach upset"},
            ],
            "next_appointment": review.strftime("%Y-%m-%dT%H:%M"),
            "next_appointment_quote": "Next review: 4 weeks, 10:00am",
        }
    )
