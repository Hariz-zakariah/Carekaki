"""Tidy how medicine names and strengths are written: "METFORMIN 850MG" -> "Metformin 850mg".

Only the look changes, never the medicine or the amount. The exact original text stays in source_quote.
"""
from __future__ import annotations

import re

_UNIT = re.compile(r"(\d+(?:\.\d+)?)\s*(mcg|mg|g|ml|iu|%)(?![a-z])", re.IGNORECASE)
# Release-type suffixes stay in capitals ("Nifedipine XR"); HCl is written that way.
_KEEP = {"SR": "SR", "XR": "XR", "CR": "CR", "ER": "ER", "MR": "MR", "XL": "XL", "LA": "LA", "HCL": "HCl"}


def tidy_strength(text: str) -> str:
    """"850MG" -> "850mg", "5 MG" -> "5mg", "1000 IU" -> "1000IU"."""
    def unit(m: re.Match) -> str:
        u = m.group(2)
        return m.group(1) + ("IU" if u.lower() == "iu" else u.lower())
    return _UNIT.sub(unit, (text or "").strip())


def tidy_name(name: str) -> str:
    """ALL-CAPS label text becomes "Metformin"; names already in mixed case are left alone."""
    name = (name or "").strip()
    letters = re.sub(r"[^A-Za-z]", "", name)
    if letters and letters.isupper():
        name = re.sub(r"[A-Za-z]+", lambda m: _KEEP.get(m.group(0).upper(), m.group(0).capitalize()), name)
    return tidy_strength(name)
