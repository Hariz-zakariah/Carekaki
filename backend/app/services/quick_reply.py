"""Instant answers for the clearest replies ("sudah", "belum", "I took it"), with no AI call.

Only a reply that is EXACTLY one of these short phrases counts. Anything longer or mixed
("dah makan tapi pening") still goes to the AI, so symptoms and questions are never missed.
"""
from __future__ import annotations

import re
from typing import Optional

from ..schemas import ReplyClassification

TAKEN_EN = "I have taken my medicine."
NOT_TAKEN_EN = "I have not taken my medicine yet."

_TAKEN = re.compile(
    r"(ya |ye )?(saya |nenek )?(sudah|dah)( makan)?( ubat)?( tadi)?"
    r"|ya|ye|yes|yep|done|taken|i (have )?(took|taken|eaten) (it|my medicine|the medicine)( already)?"
    r"|i took it|(我)?(已经)?吃(了|过)(药)?(了)?|吃好了|சாப்பிட்டேன்|மருந்து சாப்பிட்டேன்"
)
_NOT_TAKEN = re.compile(
    r"(saya |nenek )?(belum|tak|tidak)( makan)?( ubat)?( lagi)?"
    r"|not yet|no not yet|i (have not|haven't|havent) (taken|eaten) (it|my medicine)( yet)?"
    r"|(我)?还没(吃)?(药)?|没吃|இன்னும் இல்லை|இல்லை"
)


def _normalise(text: str) -> str:
    # Drop punctuation only. (Not [^\w]: Tamil vowel signs are not \w and would be lost.)
    text = re.sub(r"[.,!?;:\"()\[\]…~\-。，！？、；：]", " ", text.lower())
    return re.sub(r"\s+", " ", text).strip()


def quick_answer(text: str) -> Optional[tuple[ReplyClassification, str]]:
    """(classification, English) for a clear yes or no; None when the AI must read it."""
    t = _normalise(text)
    if not t:
        return None
    if _TAKEN.fullmatch(t):
        return ReplyClassification(category="TAKEN", summary_en=TAKEN_EN), TAKEN_EN
    if _NOT_TAKEN.fullmatch(t):
        return ReplyClassification(category="NOT_TAKEN", summary_en=NOT_TAKEN_EN), NOT_TAKEN_EN
    return None
