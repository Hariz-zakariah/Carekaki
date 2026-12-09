"""Carekaki API. Run from backend/:  uvicorn app.main:app --reload --host 0.0.0.0"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session

from .config import get_settings
from .db import get_engine, init_db
from .routers import assistant, bot, calendar, hospital, demo, documents, gp, medications, messages, reminders, schemes, today, ui_translate, visits
from .seed import seed_if_empty
from .services import scheduler
from .services.family import set_profile

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with Session(get_engine()) as session:
        seed_if_empty(session)
    if get_settings().scheduler_enabled:
        scheduler.start()
    yield
    scheduler.stop()


app = FastAPI(title="Carekaki API", version="0.1.0", lifespan=lifespan)

# Open CORS for the hackathon (phone on the same Wi-Fi). Lock this down before any real launch.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])



@app.middleware("http")
async def choose_profile(request, call_next):
    """Whose data this request is about: X-Profile: grandma | daniel (default grandma)."""
    set_profile(request.headers.get("x-profile"))
    return await call_next(request)


for module in (today, reminders, calendar, assistant, hospital, documents, medications, messages, schemes, demo, bot, ui_translate, gp, visits):
    app.include_router(module.router)


@app.get("/health")
def health():
    settings = get_settings()
    return {"status": "ok", "ai_provider": settings.effective_ai_provider,
            "demo_cache": settings.demo_cache, "tts": settings.tts_provider}
