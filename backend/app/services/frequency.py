"""Turn a prescription frequency (e.g. 'BD', 'twice daily') into SUGGESTED reminder times.

This is a fixed lookup table, not AI. The caregiver always confirms or edits the times.
"""
import re

_RULES: list[tuple[str, list[str]]] = [
    (r"\b(prn|as needed|when needed|when required)\b|需要时|bila perlu", []),
    (r"\b(qid|qds|four times|4 times)\b|每天四次|empat kali", ["08:00", "12:00", "16:00", "20:00"]),
    (r"\b(tds|tid|three times|3 times|thrice)\b|每天三次|tiga kali", ["08:00", "13:00", "19:00"]),
    (r"\b(bd|bid|twice|2 times|two times)\b|每天两次|dua kali", ["08:00", "20:00"]),
    (r"\b(nocte|at night|bedtime|before bed|every night)\b|睡前|晚上|sebelum tidur|waktu malam", ["21:00"]),
    (r"\b(om|od|every morning|in the morning|once a day|once daily|daily)\b|早上|每天一次|sekali sehari|setiap pagi|waktu pagi", ["08:00"]),
    (r"^\s*on\s*$", ["21:00"]),  # 'ON' on its own means every night
]


def suggest_times(frequency: str) -> list[str]:
    text = (frequency or "").lower()
    for pattern, times in _RULES:
        if re.search(pattern, text):
            return list(times)
    return []
