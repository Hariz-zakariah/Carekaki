from app.services.frequency import suggest_times


def test_common_frequencies():
    assert suggest_times("BD") == ["08:00", "20:00"]
    assert suggest_times("1 tab TDS") == ["08:00", "13:00", "19:00"]
    assert suggest_times("ON") == ["21:00"]
    assert suggest_times("once daily on empty stomach") == ["08:00"]
    assert suggest_times("at bedtime") == ["21:00"]
    assert suggest_times("PRN for pain") == []
    assert suggest_times("") == []
