"""Database tables. One family per demo; real auth is out of scope for the hackathon."""
from datetime import date
from typing import Optional

from pydantic import NaiveDatetime
from sqlmodel import Field, SQLModel

from .services.clock import now


class Family(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str


class Senior(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    name: str
    display_name: str = "Grandma"          # how the caregiver refers to her
    address_as: str = "Nenek"              # how the bot greets her, in her language
    preferred_language: str = "ms"         # zh | ms | ta | en
    telegram_chat_id: Optional[int] = None
    # Profile fields used only by the fixed scheme rules
    age: int = 0
    citizenship: str = "SC"                # SC | PR | other
    adl_help_count: int = 0                # daily activities needing help (0-6)
    household_income_per_person: int = 0   # S$ per month
    lives_with_caregiver: bool = True
    # Her GP clinic may read her Carekaki summary (medicines, doses, what she reported).
    # On by default: she agrees once at setup and can turn it off. None (older rows) counts as on.
    share_with_gp: Optional[bool] = True
    # Her doctor's visit note and papers (MC, memo, referral) also go to her caregiver. She can turn it off.
    share_papers_with_caregiver: Optional[bool] = True


class Caregiver(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    name: str
    work_start: str = "09:00"
    work_end: str = "18:00"
    work_days: str = "Mon,Tue,Wed,Thu,Fri"
    telegram_chat_id: Optional[int] = None  # set when the caregiver opens the bot with ?start=caregiver


class Appointment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    title: str
    starts_at: NaiveDatetime
    ends_at: NaiveDatetime
    location: str = ""
    kind: str = "doctor"                   # doctor | test | task
    escort_booked: bool = False
    escort_ref: Optional[str] = None
    source_document_id: Optional[int] = None
    # Bookings at her GP need the clinic's answer: requested | accepted | moved | cancelled | seen.
    # None for every other place (those are booked straight away).
    clinic_status: Optional[str] = None
    clinic_message: Optional[str] = None   # why the clinic moved or cancelled it


class MedicalDocument(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    uploaded_by: str = "caregiver"         # caregiver | senior
    source: str = "web"                    # web | telegram
    doc_type: str = "unknown"
    filename: str = ""
    mime_type: str = ""
    file_path: Optional[str] = None        # deleted after the caregiver confirms
    uploaded_at: NaiveDatetime = Field(default_factory=now)
    status: str = "draft"                  # draft | confirmed
    summary_en: str = ""
    extraction_json: str = "{}"            # the editable draft (see schemas.Draft)
    error: str = ""


class Medication(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    document_id: Optional[int] = None
    name: str
    strength: str = ""
    dose_text: str = ""
    frequency: str = ""                    # copied word for word from the document
    times: str = ""                        # "08:00,20:00" - confirmed by the caregiver
    food: str = ""
    end_date: Optional[date] = None
    change_type: str = "SAME"              # NEW | CHANGED | STOPPED | SAME
    source_quote: str = ""
    status: str = "confirmed"              # confirmed | stopped
    updated_at: NaiveDatetime = Field(default_factory=now)

    def time_list(self) -> list[str]:
        return [t.strip() for t in self.times.split(",") if t.strip()]


class HealthNote(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    kind: str                              # condition | allergy | warning | test | other
    text: str
    source_quote: str = ""
    document_id: Optional[int] = None
    created_at: NaiveDatetime = Field(default_factory=now)


class ReminderEvent(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    medication_id: int = Field(foreign_key="medication.id")
    scheduled_at: NaiveDatetime
    status: str = "scheduled"              # scheduled | sent | taken | not_taken | missed | cancelled
    sent_at: Optional[NaiveDatetime] = None       # first time it was sent
    last_sent_at: Optional[NaiveDatetime] = None  # last reminder or nudge sent
    nudges: int = 0                               # repeat reminders sent after the first one
    reply_text: Optional[str] = None
    reply_english: Optional[str] = None
    category: Optional[str] = None         # TAKEN | NOT_TAKEN | SYMPTOM | QUESTION | OTHER


class Message(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    direction: str                         # from_senior | to_senior
    original_text: str
    translated_text: str = ""
    language: str = "ms"
    audio_path: Optional[str] = None
    category: Optional[str] = None
    created_at: NaiveDatetime = Field(default_factory=now)


class Alert(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    kind: str                              # symptom | emergency | new_document | missed_dose | question
    text: str
    emergency: bool = False
    link: Optional[str] = None
    read: bool = False
    created_at: NaiveDatetime = Field(default_factory=now)


class VisitNote(SQLModel, table=True):
    """What the GP wrote after seeing her. Sent to the caregiver (English) and to her (her language)."""
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    appointment_id: Optional[int] = None
    clinic: str
    doctor: str
    text: str                              # as the doctor wrote it (English)
    created_at: NaiveDatetime = Field(default_factory=now)


class VisitPaper(SQLModel, table=True):
    """A paper the GP gives after the visit (MC, memo, referral...). Sent with the visit note."""
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    appointment_id: int
    kind: str = "Other"                    # MC | Referral letter | Prescription | Lab result | Memo | Other
    filename: str = ""
    mime_type: str = ""
    file_path: str = ""
    created_at: NaiveDatetime = Field(default_factory=now)
    sent_at: Optional[NaiveDatetime] = None
    to_caregiver: bool = False             # her choice when it was sent


class OutboxMessage(SQLModel, table=True):
    """Messages waiting for the Telegram bot to deliver (the bot polls /bot/outbox)."""
    id: Optional[int] = Field(default=None, primary_key=True)
    chat_id: int
    text: str
    audio_file: Optional[str] = None
    created_at: NaiveDatetime = Field(default_factory=now)
    sent: bool = False


class SchemeMatch(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    family_id: int = Field(foreign_key="family.id")
    scheme_id: str
    name: str
    reasons: str = ""
    created_at: NaiveDatetime = Field(default_factory=now)
