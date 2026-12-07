"""Speech in and out.

Speech to text: Gemini (default) transcribes AND translates the voice note in one call.
                STT_PROVIDER=whisper uses faster-whisper offline (pip install -r requirements-whisper.txt).
Text to speech: gTTS (free, no key, but unofficial - it can rate-limit).
                TTS_PROVIDER=prerecorded or a gTTS failure falls back to sample-data/demo-audio/.
                TTS_PROVIDER=off makes no audio (used in tests).
"""
from __future__ import annotations

import logging
import shutil
import tempfile
import uuid
from functools import lru_cache
from pathlib import Path
from typing import Optional

from ..config import REPO_ROOT, get_settings
from ..schemas import Transcript
from . import ai
from .i18n import GTTS_CODES

log = logging.getLogger("carekaki.speech")
PRERECORDED_DIR = REPO_ROOT / "sample-data" / "demo-audio"


def transcribe(audio: bytes, mime: str) -> Transcript:
    if get_settings().stt_provider == "whisper":
        return _whisper_transcribe(audio)
    return ai.transcribe_and_translate(audio, mime)


@lru_cache
def _whisper_model():
    from faster_whisper import WhisperModel  # optional dependency

    return WhisperModel("small", compute_type="int8")


def _whisper_transcribe(audio: bytes) -> Transcript:
    with tempfile.NamedTemporaryFile(suffix=".ogg", delete=False) as f:
        f.write(audio)
        path = f.name
    segments, info = _whisper_model().transcribe(path)
    original = "".join(s.text for s in segments).strip()
    lang = {"id": "ms"}.get(info.language, info.language)  # Whisper often hears Malay as Indonesian
    lang = lang if lang in ("zh", "ms", "ta", "en") else "ms"
    english = original if lang == "en" else ai.translate(original, "en")
    Path(path).unlink(missing_ok=True)
    return Transcript(original=original, english=english, language=lang)


def synthesize(text: str, lang: str, demo_key: Optional[str] = None) -> Optional[str]:
    """Make an MP3 and return its file name inside the audio folder (or None)."""
    settings = get_settings()
    if settings.tts_provider == "off" or not text.strip():
        return None
    if settings.tts_provider != "prerecorded":
        try:
            from gtts import gTTS

            name = f"{uuid.uuid4().hex}.mp3"
            gTTS(text=text, lang=GTTS_CODES.get(lang, "en")).save(str(settings.audio_dir / name))
            return name
        except Exception as err:  # noqa: BLE001 - gTTS raises many error types
            log.warning("gTTS failed, trying pre-recorded audio: %s", err)
    return _prerecorded(demo_key)


def _prerecorded(demo_key: Optional[str]) -> Optional[str]:
    if not demo_key:
        return None
    source = PRERECORDED_DIR / f"{demo_key}.mp3"
    if not source.exists():
        return None
    name = f"{uuid.uuid4().hex}.mp3"
    shutil.copy(source, get_settings().audio_dir / name)
    return name
