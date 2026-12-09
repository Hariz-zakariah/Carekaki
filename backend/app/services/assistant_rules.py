"""Fixed rules for the "Ask Carekaki" assistant. No AI, standard library only.

Used two ways:
- as the backup when Gemini is down, out of quota or AI_PROVIDER=mock
- for booking checks: clinic opening hours, made-up "full" slots, clashes, suggestions
"""
from __future__ import annotations

import re
from datetime import date, datetime, time, timedelta

CLINICS = [
    "Kaki Family Clinic",  # neighbourhood GP (synthetic); its own slot limits, see services/gp.py
    "Bedok Polyclinic",
    "Tampines Polyclinic",
    "Pasir Ris Polyclinic",
    "Marine Parade Polyclinic",
    "Geylang Polyclinic",
    "Changi General Hospital",
]

INTENTS = [
    ("confirm_meds", r"(confirm|approve|sahkan).*(medicine|medication|ubat|times|jadual)|new medicine|ubat baru"),
    ("reschedule", r"reschedul|postpone|move (my |the )?(appointment|visit)|change (my |the )?(appointment|visit)|tukar (temujanji|tarikh)"),
    ("cancel_appt", r"cancel (my |the )?(appointment|visit|booking)|batal(kan)? temujanji"),
    ("queue", r"queue|q number|register (for|my)|nombor giliran|daftar"),
    ("pay", r"\bpay\b|bill|payment|invoice|bayar"),
    ("refill", r"refill|run(ning)? out|more medicine|deliver|habis|tambah ubat"),
    ("labs", r"cholesterol|hba1c|blood sugar|sugar level|\blab|test result|kidney|egfr|blood pressure|gula|kolesterol"),
    ("chas", r"\bchas\b|healthier ?sg|pioneer|merdeka"),
    ("book", r"book|doctor|appointment|clinic|polyclinic|hospital|see a doc|doktor|temujanji|jumpa|klinik"),
    ("medicine", r"medicine|medication|pill|tablet|ubat|reminder"),
    ("family", r"family|access|share|caregiver|keluarga|\bqr\b|allow|daniel"),
    ("schemes", r"scheme|subsid|financial|money|grant|bantuan|support"),
    ("summary", r"summary|record|history|report|rekod|sejarah|health|immunis|vaccin|x-ray|discharge"),
    ("chat", r"message|chat|mesej"),
]

_YES = re.compile(r"^\s*(yes|yeah|yep|ok|okay|sure|confirm|go ahead|book it|do it|allow|approve|ya|iya|boleh|betul|setuju|baik)\b", re.I)
_NO = re.compile(r"^\s*(no|nope|not now|later|cancel|stop|don'?t|decline|tak|tidak|jangan|batal|nanti)\b", re.I)

_WEEKDAYS = {
    "monday": 0, "mon": 0, "isnin": 0,
    "tuesday": 1, "tue": 1, "tues": 1, "selasa": 1,
    "wednesday": 2, "wed": 2, "rabu": 2,
    "thursday": 3, "thu": 3, "thurs": 3, "khamis": 3,
    "friday": 4, "fri": 4, "jumaat": 4,
    "saturday": 5, "sat": 5, "sabtu": 5,
    "sunday": 6, "sun": 6, "ahad": 6,
}
_MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "mac": 3, "apr": 4, "may": 5, "mei": 5, "jun": 6, "jul": 7,
    "aug": 8, "ogo": 8, "sep": 9, "oct": 10, "okt": 10, "nov": 11, "dec": 12, "dis": 12,
}

# Opening hours: weekday -> (open hour, last start hour). Sunday closed.
OPEN_HOURS = {0: (8, 16), 1: (8, 16), 2: (8, 16), 3: (8, 16), 4: (8, 16), 5: (8, 11)}


# ---------------------------------------------------------------- understanding text
def detect_intent(text: str) -> str:
    t = text.lower()
    for name, pattern in INTENTS:
        if re.search(pattern, t):
            return name
    return "unknown"


def find_clinic(text: str) -> str:
    t = text.lower()
    for clinic in CLINICS:
        if clinic.split()[0].lower() in t:
            return clinic
    if re.search(r"\bcgh\b|changi", t):
        return "Changi General Hospital"
    if re.search(r"\bgp\b|family clinic|klinik keluarga|dr lim|doktor lim", t):
        return "Kaki Family Clinic"
    return ""


def parse_answer(text: str) -> str:
    if _YES.search(text):
        return "yes"
    if _NO.search(text):
        return "no"
    return ""


def parse_date(text: str, today: date) -> date | None:
    t = text.lower()
    if re.search(r"day after tomorrow|lusa", t):
        return today + timedelta(days=2)
    if re.search(r"tomorrow|tmr|esok", t):
        return today + timedelta(days=1)
    if re.search(r"today|hari ini", t):
        return today
    # 12 Dec / Dec 12 / 12 Disember
    m = re.search(r"\b(\d{1,2})\s*(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*", t) or None
    if m and m.group(2) in _MONTHS:
        return _future(int(m.group(1)), _MONTHS[m.group(2)], today)
    m = re.search(r"\b([a-z]{3})[a-z]*\s+(\d{1,2})\b", t)
    if m and m.group(1) in _MONTHS:
        return _future(int(m.group(2)), _MONTHS[m.group(1)], today)
    # 12/12
    m = re.search(r"\b(\d{1,2})/(\d{1,2})\b", t)
    if m:
        return _future(int(m.group(1)), int(m.group(2)), today)
    for word, wd in _WEEKDAYS.items():
        if re.search(rf"\b{word}\b", t):
            ahead = (wd - today.weekday()) % 7 or 7  # the next one after today
            return today + timedelta(days=ahead)
    if re.search(r"next week|minggu depan", t):
        return today + timedelta(days=7 - today.weekday())
    return None


def _future(day: int, month: int, today: date) -> date | None:
    try:
        d = date(today.year, month, day)
    except ValueError:
        return None
    if d < today:
        try:
            d = date(today.year + 1, month, day)
        except ValueError:
            return None
    return d


# Hours said as words after "pukul" / "jam" / "at": "pukul sepuluh pagi", "at ten".
_HOUR_WORDS = {
    "dua belas": 12, "sebelas": 11, "sepuluh": 10, "sembilan": 9, "lapan": 8, "tujuh": 7, "enam": 6,
    "lima": 5, "empat": 4, "tiga": 3, "dua": 2, "satu": 1,
    "twelve": 12, "eleven": 11, "ten": 10, "nine": 9, "eight": 8, "seven": 7, "six": 6,
    "five": 5, "four": 4, "three": 3, "two": 2, "one": 1,
}
_HOUR_WORD = re.compile(r"\b(pukul|jam|at)\s+(" + "|".join(_HOUR_WORDS) + r")\b")


def parse_time(text: str) -> time | None:
    t = _HOUR_WORD.sub(lambda m: f"{m.group(1)} {_HOUR_WORDS[m.group(2)]}", text.lower())
    m = re.search(r"\b(\d{1,2})[:.](\d{2})\s*(am|pm|pagi|petang|malam)?", t)
    if m:
        return _hm(int(m.group(1)), int(m.group(2)), m.group(3))
    m = re.search(r"\b(\d{1,2})\s*(am|pm)\b", t) or re.search(r"(?:pukul|at|jam)\s+(\d{1,2})\b\s*(pagi|petang|malam)?", t)
    if m:
        return _hm(int(m.group(1)), 0, m.group(2))
    if re.search(r"noon|tengah hari", t):
        return time(12, 0)
    if re.search(r"morning|pagi", t):
        return time(9, 0)
    if re.search(r"afternoon|petang", t):
        return time(14, 0)
    if re.search(r"evening", t):
        return time(16, 0)
    return None


def _hm(hour: int, minute: int, suffix: str | None) -> time | None:
    if suffix in ("pm", "petang", "malam") and hour < 12:
        hour += 12
    elif suffix in ("am", "pagi") and hour == 12:
        hour = 0
    elif suffix is None and 1 <= hour <= 6:
        hour += 12  # "at 3" for a clinic visit means 3 pm
    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        return None
    return time(hour, minute)


def rules_parse(text: str, today: date) -> dict:
    d = parse_date(text, today)
    t = parse_time(text)
    return {
        "intent": detect_intent(text),
        "clinic": find_clinic(text),
        "date": d.isoformat() if d else "",
        "time": t.strftime("%H:%M") if t else "",
        "answer": parse_answer(text),
    }


# ---------------------------------------------------------------- booking checks
def is_open(starts: datetime) -> bool:
    hours = OPEN_HOURS.get(starts.weekday())
    return bool(hours) and hours[0] <= starts.hour <= hours[1]


def is_full(clinic: str, starts: datetime) -> bool:
    """Made-up for the demo: about one in three slots is fully booked, always the same ones."""
    return (starts.toordinal() + starts.hour + len(clinic)) % 3 == 0


def _clash(starts: datetime, booked: list[tuple[datetime, datetime, str]]) -> str:
    ends = starts + timedelta(hours=1)
    for b_start, b_end, title in booked:
        if starts < b_end and ends > b_start:
            return title
    return ""


def _free(clinic: str, starts: datetime, booked, now: datetime, full=None) -> bool:
    full = full or is_full
    return starts > now and is_open(starts) and not full(clinic, starts) and not _clash(starts, booked)


def check_slot(clinic: str, starts: datetime, booked: list[tuple[datetime, datetime, str]], now: datetime,
               full=None) -> dict:
    """full(clinic, starts) -> bool; defaults to the made-up rule. The GP passes its real slot count."""
    full = full or is_full
    """Is this visit possible? If not, say why and suggest the 3 nearest free times."""
    reason = ""
    if starts <= now:
        reason = "That time has already passed."
    elif not is_open(starts):
        reason = f"{clinic} is closed then." if starts.weekday() == 6 else f"{clinic} is not open at that hour."
    else:
        clash = _clash(starts, booked)
        if clash:
            reason = f"There is already '{clash}' at that time."
        elif full(clinic, starts):
            reason = f"{clinic} is fully booked at that time."
    if not reason:
        return {"available": True, "reason": "", "suggestions": []}

    suggestions: list[datetime] = []
    day = starts.date() if starts > now else now.date()
    for offset in range(0, 14):
        d = day + timedelta(days=offset)
        hours = sorted(range(7, 18), key=lambda h: abs(h - starts.hour))  # nearest hour first
        for h in hours:
            cand = datetime.combine(d, time(h, 0))
            if cand != starts and _free(clinic, cand, booked, now, full):
                suggestions.append(cand)
            if len(suggestions) == 3:
                break
        if len(suggestions) == 3:
            break
    suggestions.sort()
    return {"available": False, "reason": reason, "suggestions": [s.isoformat(timespec="minutes") for s in suggestions]}
