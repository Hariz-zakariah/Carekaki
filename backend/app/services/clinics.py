"""Clinic suggestions for booking: the clinics she goes to most, and the ones nearest to her.

Coordinates are approximate (good enough to rank by distance). Past visits come from the
appointments in Carekaki plus a MOCK visit history from the hospital feed. Standard library only.
"""
from __future__ import annotations

from collections import Counter
from math import asin, cos, radians, sin, sqrt

# name -> (latitude, longitude), approximate
CLINIC_LOCATIONS = {
    "Kaki Family Clinic": (1.3342, 103.9283),  # neighbourhood GP, a few minutes' walk (synthetic)
    "Bedok Polyclinic": (1.3263, 103.9302),
    "Tampines Polyclinic": (1.3537, 103.9440),
    "Pasir Ris Polyclinic": (1.3729, 103.9497),
    "Marine Parade Polyclinic": (1.3025, 103.9071),
    "Geylang Polyclinic": (1.3197, 103.8873),
    "Changi General Hospital": (1.3402, 103.9496),
}

# Sample home (Bedok North) used when the phone can't share its location.
HOME = (1.3330, 103.9270)

# MOCK: visits found in each profile's hospital records over the last 2 years.
PAST_VISITS = {
    "grandma": Counter({"Bedok Polyclinic": 6, "Kaki Family Clinic": 4, "Changi General Hospital": 2}),
    "daniel": Counter({"Tampines Polyclinic": 3}),
}


def distance_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Straight-line distance on the earth (haversine)."""
    lat1, lon1, lat2, lon2 = map(radians, (*a, *b))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(h))


def suggest(appointment_locations: list[str], here: tuple[float, float] | None = None, prefer: str = "",
            profile: str = "grandma") -> dict:
    """Rank clinics. prefer: "" (best mix) | "nearest" | "usual".

    Default order: the one she visits most first, then the nearest ones she hasn't been
    suggested yet. Each entry says WHY it was suggested, so the assistant can say it.
    """
    origin = here or HOME
    visits = PAST_VISITS.get(profile, Counter()).copy()
    for loc in appointment_locations:
        for name in CLINIC_LOCATIONS:
            if loc and name.split()[0].lower() in loc.lower():
                visits[name] += 1

    rows = []
    for name, coords in CLINIC_LOCATIONS.items():
        rows.append({"name": name, "km": round(distance_km(origin, coords), 1), "visits": visits.get(name, 0)})

    by_distance = sorted(rows, key=lambda r: r["km"])
    by_visits = sorted((r for r in rows if r["visits"]), key=lambda r: (-r["visits"], r["km"]))

    if prefer == "nearest":
        order = by_distance
    elif prefer == "usual":
        order = by_visits + [r for r in by_distance if r not in by_visits]
    else:
        order = by_visits[:1] + [r for r in by_distance if r not in by_visits[:1]]

    nearest = by_distance[0]["name"]
    usual = by_visits[0]["name"] if by_visits else ""
    for r in order:
        why = []
        if r["name"] == usual:
            why.append(f"you go here most ({r['visits']} visits)")
        elif r["visits"]:
            why.append(f"visited {r['visits']} {'time' if r['visits'] == 1 else 'times'}")
        if r["name"] == nearest:
            why.append("nearest to you")
        why.append(f"{r['km']} km away")
        r["why"] = ", ".join(why)
    return {
        "from": "your location" if here else "home",
        "nearest": nearest,
        "usual": usual,
        "suggestions": order[:3],
    }
