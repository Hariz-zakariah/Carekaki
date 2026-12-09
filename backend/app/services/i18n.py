"""Fixed bot phrases in each language. Ask a native speaker to check before the demo."""

import re

LANG_NAMES = {"zh": "Mandarin Chinese (Simplified)", "ms": "Malay", "ta": "Tamil", "en": "English"}
GTTS_CODES = {"zh": "zh-CN", "ms": "ms", "ta": "ta", "en": "en"}

_PHRASES = {
    "reminder": {
        "zh": "{who}，现在是吃药时间：{med}，{dose}。吃了吗？请用语音回答。",
        "ms": "{who}, sekarang masa makan ubat: {med}, {dose}. Sudah makan? Sila jawab dengan suara.",
        "ta": "{who}, இப்போது மருந்து சாப்பிடும் நேரம்: {med}, {dose}. சாப்பிட்டீர்களா? குரலில் பதில் சொல்லுங்கள்.",
        "en": "{who}, it is time for your medicine: {med}, {dose}. Have you taken it? Please reply by voice.",
    },
    # One message for every medicine due at the same time. {meds} = "Amlodipine 5mg 1 tab; Metformin ..."
    "reminder_slot": {
        "zh": "{who}，现在是吃药时间：{meds}。吃了吗？请用语音或文字回答。",
        "ms": "{who}, sekarang masa makan ubat: {meds}. Sudah makan? Sila jawab dengan suara atau tulis.",
        "ta": "{who}, இப்போது மருந்து சாப்பிடும் நேரம்: {meds}. சாப்பிட்டீர்களா? குரலிலோ எழுத்திலோ பதில் சொல்லுங்கள்.",
        "en": "{who}, it is time for your medicine: {meds}. Have you taken it? Please reply by voice or text.",
    },
    # Repeat every REMINDER_REPEAT_MINUTES until she replies. {meds} = medicine names only.
    "nudge": {
        "zh": "{who}，吃药了吗？{meds}。请回答我。",
        "ms": "{who}, sudah makan ubat? {meds}. Sila jawab ya.",
        "ta": "{who}, மருந்து சாப்பிட்டீர்களா? {meds}. தயவுசெய்து பதில் சொல்லுங்கள்.",
        "en": "{who}, have you taken your medicine? {meds}. Please reply.",
    },
    # The reply was unclear ("ok", "ah", a silent voice note): ask for a clear yes or no.
    "ask_again": {
        "zh": "{who}，你吃药了吗？请回答“吃了”或“还没”。",
        "ms": "{who}, sudah makan ubat? Sila jawab \"sudah\" atau \"belum\".",
        "ta": "{who}, மருந்து சாப்பிட்டீர்களா? \"சாப்பிட்டேன்\" அல்லது \"இல்லை\" என்று பதில் சொல்லுங்கள்.",
        "en": "{who}, have you taken your medicine? Please answer \"yes\" or \"not yet\".",
    },
    "doc_received": {
        "zh": "收到了！{caregiver}会帮你看一看。",
        "ms": "Terima kasih! {caregiver} akan semak dokumen ini.",
        "ta": "கிடைத்தது! {caregiver} இதைச் சரிபார்ப்பார்.",
        "en": "Got it! {caregiver} will check it for you.",
    },
    "ack_taken": {
        "zh": "好的，谢谢{who}！",
        "ms": "Baik, terima kasih {who}!",
        "ta": "சரி, நன்றி {who}!",
        "en": "Thank you, {who}!",
    },
    "ack_symptom": {
        "zh": "我已经告诉{caregiver}了。如果很不舒服，请马上打995。",
        "ms": "Saya sudah beritahu {caregiver}. Jika rasa sangat tidak sihat, sila telefon 995 segera.",
        "ta": "{caregiver}-க்குச் சொல்லிவிட்டேன். மிகவும் உடல்நிலை சரியில்லை என்றால், உடனே 995-ஐ அழையுங்கள்.",
        "en": "I have told {caregiver}. If you feel very unwell, call 995 now.",
    },
    "ack_other": {
        "zh": "收到了，我会告诉{caregiver}。",
        "ms": "Baik, saya akan beritahu {caregiver}.",
        "ta": "சரி, {caregiver}-க்குச் சொல்கிறேன்.",
        "en": "Got it, I will let {caregiver} know.",
    },
    "welcome": {
        "zh": "你好{who}！我是 Carekaki。吃药时间到了我会提醒你。你可以用语音回答我。",
        "ms": "Hai {who}! Saya Carekaki. Saya akan ingatkan masa makan ubat. Anda boleh jawab dengan suara.",
        "ta": "வணக்கம் {who}! நான் Carekaki. மருந்து நேரத்தில் நினைவூட்டுவேன். குரலில் பதில் சொல்லலாம்.",
        "en": "Hello {who}! I am Carekaki. I will remind you when it is time for your medicine. You can reply by voice.",
    },
}

_DOSE_PHRASE = {
    "zh": "片",
    "ms": "biji",
    "ta": "மாத்திரை",
    "en": "Tablet",
}


def phrase(key: str, lang: str, **values: str) -> str:
    templates = _PHRASES[key]
    if "dose" in values:
        translate(lang, values)
    return templates.get(lang, templates["en"]).format(**values)

def translate(lang: str, values: dict):
    # Doses come from prescriptions as written ("1 tablet", "2 Tablets"), so match any case.
    # English is left as written, so "2 tablets" does not become "2 Tablet".
    if values["dose"] and lang in _DOSE_PHRASE and lang != "en":
        values["dose"] = re.sub(r"tablets?", _DOSE_PHRASE[lang], values["dose"], flags=re.I) 
