"""Carekaki Telegram bot for the senior. Voice in, voice out. No app to learn.

Run from bot/:  python bot.py
Needs TELEGRAM_BOT_TOKEN and BACKEND_URL in the repo-root .env, and the backend running.
"""
import logging
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

import httpx  # noqa: E402
from telegram import Update  # noqa: E402
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters  # noqa: E402

import api_client as api  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)
log = logging.getLogger("carekaki.bot")

SORRY = "Sorry, something went wrong. Maaf, ada masalah."


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text("hello 👋")
    # t.me/<bot>?start=caregiver links this chat to the caregiver (alerts only); plain /start = the senior.
    role = "caregiver" if context.args and context.args[0] == "caregiver" else "senior"
    try:
        info = await api.register(update.effective_chat.id, update.effective_user.full_name, role)
        await update.message.reply_text(info["welcome"])
    except httpx.HTTPError as err:
        log.error("register failed: %s", err)
        await update.message.reply_text("Backend is not running yet. Sistem belum sedia.")


async def on_voice(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    voice = update.message.voice or update.message.audio
    file = await voice.get_file()
    data = bytes(await file.download_as_bytearray())
    try:
        await api.send_voice_reply(update.effective_chat.id, data, voice.mime_type or "audio/ogg")
        # The spoken answer arrives through the outbox (see poll_outbox).
    except httpx.HTTPError as err:
        log.error("voice forward failed: %s", err)
        await update.message.reply_text(SORRY)


async def on_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    try:
        await api.send_text_reply(update.effective_chat.id, update.message.text)
    except httpx.HTTPError as err:
        log.error("text forward failed: %s", err)
        await update.message.reply_text(SORRY)


async def on_photo_or_file(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.message
    if msg.photo:
        tg_file, name, mime = await msg.photo[-1].get_file(), "photo.jpg", "image/jpeg"
    else:
        doc = msg.document
        tg_file, name, mime = await doc.get_file(), doc.file_name or "document", doc.mime_type or ""
    data = bytes(await tg_file.download_as_bytearray())
    try:
        await api.upload_document(update.effective_chat.id, data, name, mime)
    except httpx.HTTPStatusError as err:
        log.error("upload failed: %s", err.response.text)
        await msg.reply_text("Please send a photo or a PDF. Sila hantar gambar atau PDF.")
    except httpx.HTTPError as err:
        log.error("upload failed: %s", err)
        await msg.reply_text(SORRY)


async def poll_outbox(context: ContextTypes.DEFAULT_TYPE) -> None:
    """Deliver reminders and replies the backend has queued for the senior."""
    try:
        items = await api.outbox()
    except httpx.HTTPError:
        return  # backend not up yet; try again next round
    for item in items:
        try:
            if item.get("audio_url"):
                audio = await api.get_audio(item["audio_url"])
                await context.bot.send_voice(item["chat_id"], voice=audio, caption=item["text"])
            else:
                await context.bot.send_message(item["chat_id"], item["text"])
            await api.mark_sent(item["id"])
        except Exception as err:  # noqa: BLE001 - keep the loop alive for the next item
            log.error("could not deliver outbox item %s: %s", item["id"], err)


def main() -> None:
    token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    if not token:
        raise SystemExit("TELEGRAM_BOT_TOKEN is missing. Put it in the .env file at the repo root.")
    # concurrent_updates: a slow message (waiting for the AI) must not hold up the next one.
    app = Application.builder().token(token).concurrent_updates(True).build()
    app.add_handler(CommandHandler("start", start))
    app.add_handler(MessageHandler(filters.VOICE | filters.AUDIO, on_voice))
    app.add_handler(MessageHandler(filters.PHOTO | filters.Document.IMAGE | filters.Document.PDF, on_photo_or_file))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_text))
    app.job_queue.run_repeating(poll_outbox, interval=5, first=2)
    log.info("Carekaki bot running (long polling). Press Ctrl+C to stop.")
    app.run_polling()


if __name__ == "__main__":
    main()
