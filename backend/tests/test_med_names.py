"""Medicine names look tidy; the amount and the original text never change."""
import pytest

from app.schemas import ExtractedMedicine, Extraction
from app.services.med_names import tidy_name, tidy_strength
from app.services.records import build_draft


@pytest.mark.parametrize("raw, tidy", [
    ("METFORMIN", "Metformin"), ("METFORMIN 850MG", "Metformin 850mg"),
    ("AMLODIPINE BESYLATE", "Amlodipine Besylate"), ("NIFEDIPINE XR", "Nifedipine XR"),
    ("METFORMIN HCL", "Metformin HCl"), ("CO-AMOXICLAV", "Co-Amoxiclav"),
    ("Co-Amoxiclav", "Co-Amoxiclav"), ("Metformin", "Metformin"), ("", ""),
])
def test_tidy_name(raw, tidy):
    assert tidy_name(raw) == tidy


@pytest.mark.parametrize("raw, tidy", [
    ("850MG", "850mg"), ("5 MG", "5mg"), ("0.5MG", "0.5mg"), ("100MCG", "100mcg"),
    ("1000 IU", "1000IU"), ("10ML", "10ml"), ("1%", "1%"), ("500mg/5ml", "500mg/5ml"), ("", ""),
])
def test_tidy_strength(raw, tidy):
    assert tidy_strength(raw) == tidy


def test_draft_is_tidy_but_keeps_the_original_quote():
    quote = "METFORMIN 850MG 1 TAB BD"
    extraction = Extraction(medicines=[ExtractedMedicine(name="METFORMIN", strength="850MG", frequency="BD",
                                                         source_quote=quote)])
    med = build_draft(extraction, []).medicines[0]
    assert (med.name, med.strength, med.source_quote) == ("Metformin", "850mg", quote)
