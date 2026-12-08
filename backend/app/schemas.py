"""Shapes for AI output and API bodies. AI output is always validated here before saving."""
from typing import Literal, Optional

from pydantic import BaseModel, Field

ChangeType = Literal["NEW", "CHANGED", "STOPPED", "SAME"]
NoteKind = Literal["condition", "allergy", "warning", "test", "other"]


# ---------- What the AI must return for a medical document ----------
class ExtractedMedicine(BaseModel):
    name: str
    strength: str = ""
    dose_text: str = Field("", description="Amount per dose, copied as written, e.g. '1 tablet'")
    frequency: str = Field("", description="How often, copied as written, e.g. 'BD', 'twice daily'")
    food: str = Field("", description="with food / after food / before food, as written, or ''")
    duration: str = Field("", description="Duration or end date as written, or ''")
    change_type: ChangeType = "NEW"
    source_quote: str = Field("", description="Exact text from the document for this medicine")
    unreadable_fields: list[str] = Field(default_factory=list)


class KeyPoint(BaseModel):
    kind: NoteKind
    text: str
    source_quote: str = ""


class Extraction(BaseModel):
    doc_type: str = "unknown"
    summary_en: str = ""
    medicines: list[ExtractedMedicine] = Field(default_factory=list)
    key_points: list[KeyPoint] = Field(default_factory=list)
    next_appointment: str = Field("", description="ISO date-time like 2027-01-05T10:00, or ''")
    next_appointment_quote: str = ""
    unreadable: bool = False


# ---------- The editable draft the caregiver reviews ----------
class DraftMedicine(ExtractedMedicine):
    times: list[str] = Field(default_factory=list, description="Suggested reminder times HH:MM")
    needs_times: bool = False


class Draft(BaseModel):
    doc_type: str = "unknown"
    summary_en: str = ""
    medicines: list[DraftMedicine] = Field(default_factory=list)
    key_points: list[KeyPoint] = Field(default_factory=list)
    next_appointment: str = ""
    next_appointment_quote: str = ""
    unreadable: bool = False


class ConfirmRequest(BaseModel):
    medicines: list[DraftMedicine] = Field(default_factory=list)
    key_points: list[KeyPoint] = Field(default_factory=list)
    next_appointment: str = ""
    next_appointment_title: str = "Follow-up review"


# ---------- Replies from the senior ----------
Category = Literal["TAKEN", "NOT_TAKEN", "SYMPTOM", "QUESTION", "OTHER"]


class ReplyClassification(BaseModel):
    category: Category
    emergency: bool = False
    summary_en: str = ""


class ReplyUnderstanding(ReplyClassification):
    """Translation and classification of a typed reply, from ONE AI call."""
    english: str


class Transcript(BaseModel):
    original: str
    english: str
    language: str = "ms"


# ---------- Other request bodies ----------
class AppointmentIn(BaseModel):
    title: str
    starts_at: str
    ends_at: Optional[str] = None
    location: str = ""
    kind: str = "doctor"


class HomageBookingIn(BaseModel):
    appointment_id: int


class ToSeniorIn(BaseModel):
    text: str


class SimulateReplyIn(BaseModel):
    text: str


class SchemeProfile(BaseModel):
    age: Optional[int] = None
    citizenship: Optional[str] = None
    adl_help_count: Optional[int] = None
    household_income_per_person: Optional[int] = None
    lives_with_caregiver: Optional[bool] = None


class RegisterChatIn(BaseModel):
    chat_id: int
    name: str = ""
    role: Literal["senior", "caregiver"] = "senior"  # "caregiver" from t.me/<bot>?start=caregiver


class LanguageIn(BaseModel):
    language: Literal["zh", "ms", "ta", "en"]
    chat_id: Optional[int] = None  # from the bot's language buttons; empty = the web app's senior


# ---------- Ask Carekaki assistant ----------
class AssistantIn(BaseModel):
    text: str
    expecting: str = ""   # what the assistant just asked for: clinic | when | confirm | ""


class AssistantParse(BaseModel):
    intent: str = "unknown"   # book | reschedule | cancel_appt | queue | pay | refill | labs | chas | confirm_meds | medicine | family | schemes | summary | chat | unknown
    clinic: str = ""
    date: str = ""            # YYYY-MM-DD or ""
    time: str = ""            # HH:MM (24h) or ""
    answer: str = ""          # yes | no | ""


class SlotCheckIn(BaseModel):
    location: str
    starts_at: str            # YYYY-MM-DDTHH:MM
    ignore_id: Optional[int] = None  # the appointment being moved (so it doesn't clash with itself)

