"""Settings read from the .env file at the repo root (never commit .env)."""
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
import os

from dotenv import load_dotenv

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = Path(__file__).resolve().parents[1]
load_dotenv(REPO_ROOT / ".env")


def _env(name: str, default: str = "") -> str:
    return (os.getenv(name) or default).strip()


@dataclass(frozen=True)
class Settings:
    ai_provider: str
    gemini_api_key: str
    gemini_model: str
    demo_cache: bool
    stt_provider: str
    tts_provider: str
    database_url: str
    scheduler_enabled: bool
    upload_dir: Path
    audio_dir: Path
    reminder_repeat_minutes: int = 15

    @property
    def effective_ai_provider(self) -> str:
        """Fall back to the mock provider when Gemini is chosen but not configured."""
        if self.ai_provider == "gemini" and not (self.gemini_api_key and self.gemini_model):
            return "mock"
        return self.ai_provider


@lru_cache
def get_settings() -> Settings:
    upload_dir = BACKEND_DIR / "uploads"
    audio_dir = BACKEND_DIR / "audio"
    upload_dir.mkdir(exist_ok=True)
    audio_dir.mkdir(exist_ok=True)
    return Settings(
        ai_provider=_env("AI_PROVIDER", "gemini").lower(),
        gemini_api_key=_env("GEMINI_API_KEY"),
        gemini_model=_env("GEMINI_MODEL"),
        demo_cache=_env("DEMO_CACHE", "off").lower() == "on",
        stt_provider=_env("STT_PROVIDER", "gemini").lower(),
        tts_provider=_env("TTS_PROVIDER", "gtts").lower(),
        database_url=_env("DATABASE_URL", f"sqlite:///{BACKEND_DIR / 'carekaki.db'}"),
        scheduler_enabled=_env("SCHEDULER", "on").lower() == "on",
        upload_dir=upload_dir,
        audio_dir=audio_dir,
        reminder_repeat_minutes=max(1, int(_env("REMINDER_REPEAT_MINUTES", "15") or 15)),
    )
