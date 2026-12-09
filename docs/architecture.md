# Architecture

## Parts

| Part | Tech | Talks to |
|---|---|---|
| `web/` caregiver app | React + Vite + Tailwind | backend over HTTP |
| `bot/` senior's Telegram bot | python-telegram-bot v21, long polling | Telegram, and the backend over HTTP only |
| `backend/` API | FastAPI, SQLModel + SQLite, APScheduler | Gemini API, gTTS |
| `backend/app/services/ai.py` | every AI call (Gemini or mock) | Gemini API |
| `backend/app/services/speech.py` | voice in (Gemini or faster-whisper), voice out (gTTS) | Gemini, gTTS |
| `backend/app/rules/` | fixed scheme rules + amounts config | none |
| `backend/app/services/homage_mock.py` | fake escort booking | none |

The backend never holds the Telegram token. It puts messages for the senior in an **outbox**
table; the bot polls `GET /bot/outbox` every 5 seconds and delivers them.

## Data flow

```mermaid
sequenceDiagram
    participant D as Daniel (web)
    participant API as Backend
    participant AI as Gemini
    participant B as Bot
    participant G as Grandma (Telegram)

    D->>API: POST /documents/upload (photo/PDF)
    API->>AI: read document, return JSON
    API-->>D: DRAFT (NEW / CHANGED / STOPPED / SAME)
    D->>API: POST /documents/{id}/confirm (checked)
    API->>API: update medicines, create reminders
    Note over API: Scheduler, every minute
    API->>B: outbox: Malay voice reminder
    B->>G: voice note
    G->>B: voice reply
    B->>API: POST /messages/from-senior (audio)
    API->>AI: transcribe + translate, then classify
    API-->>D: alert in English (SYMPTOM)
    D->>API: POST /messages/to-senior (English)
    API->>AI: translate to Malay
    API->>B: outbox: Malay voice note
    B->>G: voice note
```

## Data model

| Table | Key fields |
|---|---|
| Family | name |
| Senior | name, display_name, address_as, preferred_language, telegram_chat_id, age, citizenship, adl_help_count, household_income_per_person, lives_with_caregiver |
| Caregiver | name, work_start, work_end, work_days |
| Appointment | title, starts_at, ends_at, location, escort_booked, escort_ref |
| MedicalDocument | uploaded_by (caregiver/senior), source (web/telegram), doc_type, status (draft/confirmed), summary_en, extraction_json |
| Medication | name, strength, dose_text, frequency, times, food, change_type, source_quote, status (confirmed/stopped) |
| HealthNote | kind (allergy/condition/warning/test/other), text, source_quote |
| ReminderEvent | scheduled_at, status (scheduled/sent/taken/not_taken/missed/cancelled), reply_text, reply_english, category |
| Message | direction, original_text, translated_text, language, audio_path, category |
| Alert | kind, text, emergency, link, read |
| OutboxMessage | chat_id, text, audio_file, sent |
| SchemeMatch | scheme_id, name, reasons |

## API contract

Interactive docs: http://localhost:8000/docs (always up to date).

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Is the backend up, which AI provider |
| GET | `/today` | Everything the Today page needs |
| POST | `/alerts/{id}/read` | Dismiss an alert |
| POST | `/appointments` | Add an appointment |
| GET | `/calendar?days=14` | Appointments + medicine reminders |
| GET | `/calendar/clashes` | Appointments that clash with the caregiver's work hours |
| POST | `/homage/book` | **Mocked** escort booking |
| POST | `/documents/upload` | Photo/PDF → draft (multipart: `file`, `source`, `uploaded_by`, `chat_id`) |
| GET | `/documents` | List records |
| GET | `/documents/{id}` | Draft + link to original |
| GET | `/documents/{id}/file` | The original (until confirmed) |
| POST | `/documents/{id}/confirm` | Apply the checked draft |
| GET | `/medications` | All medicines |
| GET | `/health-summary` | Current medicines, allergies, conditions, warnings, tests |
| GET | `/reminders/today` | Today's reminders |
| GET | `/messages` | Chat history |
| POST | `/messages/from-senior` | From the bot (multipart: `chat_id`, `audio` or `text`) |
| POST | `/messages/to-senior` | `{ "text": "..." }` in English |
| POST | `/schemes/check` | Fixed rules; body overrides profile fields |
| GET | `/schemes/explain/{id}` | Plain-language next steps |
| POST | `/demo/send-reminder-now` | Stage button |
| POST | `/demo/simulate-reply` | `{ "text": "..." }` as if Grandma replied |
| POST | `/demo/time-travel-missed` | Show a missed-dose alert now |
| POST | `/demo/reset` | Wipe and re-seed |
| POST | `/bot/register` | Link a Telegram chat to the senior |
| GET | `/bot/outbox` | Messages waiting for the bot |
| POST | `/bot/outbox/{id}/sent` | Mark delivered |
| GET | `/audio/{name}` | Voice-note MP3 |

### Example: draft from `POST /documents/upload`

```json
{
  "id": 1,
  "status": "draft",
  "doc_type": "doctor's memo",
  "file_url": "/documents/1/file",
  "draft": {
    "summary_en": "Metformin goes up to 850mg twice a day and Aspirin is stopped.",
    "medicines": [
      {"name": "Metformin", "strength": "850mg", "dose_text": "1 tab", "frequency": "BD",
       "food": "with meals", "change_type": "CHANGED", "times": ["08:00", "20:00"],
       "source_quote": "INCREASE Metformin to 850mg 1 tab BD with meals", "unreadable_fields": []},
      {"name": "Aspirin", "strength": "100mg", "change_type": "STOPPED", "times": [],
       "source_quote": "STOP Aspirin 100mg"}
    ],
    "key_points": [{"kind": "test", "text": "HbA1c blood test before next review",
                    "source_quote": "HbA1c blood test 1 week before next review"}],
    "next_appointment": "2027-01-04T10:00"
  }
}
```

### Example: `POST /messages/from-senior` result

```json
{
  "message": {"original_text": "Saya dah makan ubat, tapi kepala rasa pening sikit.", "translated_text": "I have taken my medicine, but my head feels a bit dizzy.",
              "category": "SYMPTOM"},
  "classification": {"category": "SYMPTOM", "emergency": false},
  "reminder_id": 12
}
```

## Settings (`.env` at the repo root)

| Name | Values | Meaning |
|---|---|---|
| `AI_PROVIDER` | `gemini` / `mock` | `mock` gives fixed answers with no key. Gemini without a key falls back to mock |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | from AI Studio | never hard-code the model name |
| `DEMO_CACHE` | `on` / `off` | `on`: replay saved AI answers (in `backend/demo_cache/`); new answers get saved |
| `STT_PROVIDER` | `gemini` / `whisper` | whisper needs `pip install -r requirements-whisper.txt` |
| `TTS_PROVIDER` | `gtts` / `prerecorded` / `off` | prerecorded uses `sample-data/demo-audio/` |
| `SCHEDULER` | `on` / `off` | the every-minute reminder job |
| `REMINDER_REPEAT_MINUTES` | number, default `15` | repeat an unanswered reminder this often, 3 times; missed after 4 × this (60 min) |
| `DEMO_SENIOR_CHAT_ID` | Telegram chat id | optional: link Grandma at seed time |
