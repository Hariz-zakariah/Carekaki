"""Reminders say the dose word in Grandma's language."""

import pytest

from app.services.i18n import phrase


@pytest.mark.parametrize(
    "lang, dose, expected",
    [
        ("ms", "1 tablet", "1 biji"),
        ("ms", "2 Tablets", "2 biji"),
        ("zh", "1 tablet", "1 片"),
        ("ta", "1 tablet", "1 மாத்திரை"),
        ("en", "2 tablets", "2 tablets"),
        ("ms", "5 ml", "5 ml"),
    ],
)
def test_dose_word_in_her_language(lang, dose, expected):
    text = phrase("reminder", lang, who="Nenek", med="Metformin", dose=dose)
    assert f"Metformin{'，' if lang == 'zh' else ', '}{expected}" in text
