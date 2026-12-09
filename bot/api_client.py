"""The bot's only way to reach data: the backend's HTTP API."""
import os

import httpx

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000").rstrip("/")
_client = httpx.AsyncClient(base_url=BACKEND_URL, timeout=120)


async def register(chat_id: int, name: str, role: str = "senior") -> dict:
    r = await _client.post("/bot/register", json={"chat_id": chat_id, "name": name, "role": role})
    r.raise_for_status()
    return r.json()


async def send_voice_reply(chat_id: int, audio: bytes, mime: str = "audio/ogg") -> dict:
    r = await _client.post("/messages/from-senior", data={"chat_id": str(chat_id)},
                           files={"audio": ("voice.ogg", audio, mime)})
    r.raise_for_status()
    return r.json()


async def send_text_reply(chat_id: int, text: str) -> dict:
    r = await _client.post("/messages/from-senior", data={"chat_id": str(chat_id), "text": text})
    r.raise_for_status()
    return r.json()


async def upload_document(chat_id: int, data: bytes, filename: str, mime: str) -> dict:
    r = await _client.post(
        "/documents/upload",
        data={"source": "telegram", "uploaded_by": "senior", "chat_id": str(chat_id)},
        files={"file": (filename, data, mime)},
    )
    r.raise_for_status()
    return r.json()


async def outbox() -> list[dict]:
    r = await _client.get("/bot/outbox")
    r.raise_for_status()
    return r.json()


async def mark_sent(item_id: int) -> None:
    (await _client.post(f"/bot/outbox/{item_id}/sent")).raise_for_status()


async def get_audio(url: str) -> bytes:
    r = await _client.get(url)
    r.raise_for_status()
    return r.content
