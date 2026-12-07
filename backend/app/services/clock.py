"""All times are Singapore local time, stored without a timezone."""
from datetime import datetime
from zoneinfo import ZoneInfo

SG = ZoneInfo("Asia/Singapore")


def now() -> datetime:
    return datetime.now(SG).replace(tzinfo=None, microsecond=0)
