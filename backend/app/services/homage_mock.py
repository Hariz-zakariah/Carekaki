"""MOCKED Homage booking. Homage has no public API, so nothing is really booked.

In a real partnership this module would call Homage's booking system instead.
"""
import random
from datetime import timedelta

from ..models import Appointment


def book_escort(appointment: Appointment) -> dict:
    ref = f"HMG-DEMO-{random.randint(1000, 9999)}"
    return {
        "booking_ref": ref,
        "status": "confirmed",
        "mocked": True,
        "service": "Medical escort (part-time Care Pro)",
        "care_pro": "Care Pro (demo)",
        "pickup": (appointment.starts_at - timedelta(minutes=45)).isoformat(timespec="minutes"),
        "note": "DEMO ONLY - Homage has no public API. A real version would book through a partnership.",
    }
