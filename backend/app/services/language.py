"""Which language did the senior just use? Fixed rules, not AI: instant, free, and works with no key.

Voice notes already come with a language from the transcriber; typed text is checked here.
The senior's chosen language (Senior.preferred_language) stays the language of reminders.
"""
from __future__ import annotations

import re

SUPPORTED = ("zh", "ms", "ta", "en")

_CHINESE = re.compile(r"[一-鿿]")
_TAMIL = re.compile(r"[஀-௿]")
# Words that only one of the two languages uses. "ok" and "no" are left out: both languages use them.
_MALAY = re.compile(r"\b(sudah|dah|belum|saya|makan|ubat|tak|tidak|sakit|pening|nak|lagi|kepala|terima|kasih|"
                    r"boleh|apa|bila|kenapa|rasa|sikit|ya)\b", re.IGNORECASE)
_ENGLISH = re.compile(r"\b(i|i'm|took|taken|take|yes|not|yet|have|haven't|medicine|pain|dizzy|feel|my|the|"
                      r"already|eaten|when|why|what)\b", re.IGNORECASE)


def detect_language(text: str, fallback: str) -> str:
    """Best guess at the language of a typed reply. Unsure (e.g. "ok") = the senior's chosen language."""
    if _CHINESE.search(text):
        return "zh"
    if _TAMIL.search(text):
        return "ta"
    malay, english = len(_MALAY.findall(text)), len(_ENGLISH.findall(text))
    if malay != english:
        return "ms" if malay > english else "en"
    return supported_or(fallback, "en")


def supported_or(lang: str | None, fallback: str) -> str:
    """Use `lang` if the bot has phrases for it, otherwise `fallback`."""
    return lang if lang in SUPPORTED else fallback
