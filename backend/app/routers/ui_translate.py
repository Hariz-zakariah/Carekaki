"""Translate the app's screen text into the language the person picked (Gemini, cached on the phone)."""
import logging

from fastapi import APIRouter
from pydantic import BaseModel, Field

from ..services import ai

router = APIRouter(tags=["ui"])
log = logging.getLogger("carekaki.ui")

LANGS = {"en", *ai.UI_LANG_NAMES}


class TranslateIn(BaseModel):
    lang: str
    texts: list[str] = Field(default_factory=list, max_length=120)


@router.post("/ui/translate")
def translate(body: TranslateIn):
    texts = [t[:400] for t in body.texts]
    if body.lang not in LANGS:
        return {"lang": body.lang, "texts": texts}
    try:
        return {"lang": body.lang, "texts": ai.translate_ui(texts, body.lang)}
    except ai.AIError as err:
        log.warning("ui translate failed, showing English: %s", err)
        return {"lang": body.lang, "texts": texts, "fallback": True}
