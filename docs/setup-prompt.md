# Carekaki – Repo Setup Prompt

Paste everything inside the box below into Claude Code (or another AI coding assistant), opened inside your freshly cloned, empty GitHub repo.

````text
You are the tech lead for a 4-person student team at Hackrift, a 5-day hackathon at the
Singapore Institute of Technology (SIT). Set up our GitHub repository so all four of us can
start building in parallel today. Work step by step, explain what you create, and stop to
ask me before installing anything system-wide.

## The hackathon
Problem statement: "How might we harness AI to make the world more sustainable, inclusive,
safe, and resilient by building practical solutions to real-world challenges?"
Judges look for: a real problem and who it affects, a working prototype, and shown impact.

## Our product: Carekaki ("kaki" is Singlish for buddy) - "Your caregiving kaki, for life."
A lifetime, voice-first, multilingual care companion that eases the burden on family
caregivers of elderly parents in Singapore.

Users:
- Caregiver (e.g. "Daniel", 38, works full time, reads English) uses a mobile-friendly web app.
- Senior (e.g. "Grandma", 81, speaks Mandarin) uses only Telegram voice notes. No app to learn.

Five features:
1. Integrated care calendar: one family calendar for doctor visits, medicines and tasks.
   If an appointment clashes with the caregiver's work hours, offer "Book a Homage escort"
   (Homage has no public API, so this is a MOCKED booking confirmation).
2. Medical record -> plan -> reminders: the caregiver (web app) OR the senior (sends a photo
   or PDF to the Telegram bot) uploads the latest medical record: doctor's prescription,
   discharge summary, memo or medicine labels. An AI vision model extracts:
   a) a medicine table: name, strength, dose as written, times per day, with/without food,
      duration or end date, and what changed versus the current medicine list
      (NEW / CHANGED / STOPPED / SAME);
   b) key points: conditions, allergies, warnings (e.g. "avoid grapefruit"), next
      appointment date, tests to do before the next visit;
   c) for every item, the exact source text it came from, plus a "could not read" flag
      instead of a guess when the scan is unclear.
   Everything is saved as a DRAFT. If the senior uploaded it, the caregiver gets an alert
   ("Grandma sent a new prescription - please review") and the bot tells the senior by voice
   that her family will check it. The caregiver reviews the draft next to the original
   document, edits it, and confirms. Only then: medicine reminders are created, STOPPED
   medicines stop reminding, the next appointment goes into the calendar, and the family's
   health summary (current medicines, allergies, conditions) is updated.
3. Voice first: at reminder time the bot sends Grandma a Telegram voice note in her language.
   She replies by voice; we transcribe it and classify it as TAKEN / NOT_TAKEN / SYMPTOM /
   QUESTION. SYMPTOM alerts the caregiver.
4. Two-way translation: Grandma's replies appear in English on the caregiver dashboard;
   the caregiver's typed English replies are sent back to Grandma as voice in her language.
   Support Mandarin, Malay and Tamil. Dialects (e.g. Hokkien) are out of scope; note this.
5. Scheme auto-prompt: from a short profile (age, number of daily activities needing help,
   household income per person, living together), FIXED hand-written rules (not AI) show
   schemes the family may qualify for, e.g. the Home Caregiving Grant. AI only rewrites the
   next steps in plain language. Put scheme amounts in one config file marked "verify with
   AIC before demo".

## Tech stack (keep it simple; the team knows Python, basic web front-end, BI and UI design)
- backend/: Python 3.11+, FastAPI, SQLModel + SQLite, APScheduler for reminders, pytest.
- bot/: python-telegram-bot v21 using long polling (no public URL needed). It talks to the
  backend only through the backend's HTTP API.
- web/: React + Vite (JavaScript, not TypeScript) + Tailwind CSS, mobile-first layout.
- AI: put every model call behind one module (backend/app/services/ai.py) with a provider
  setting in .env so we can switch to whatever the hackathon provides. Default to the
  Google Gemini API, free tier (key from Google AI Studio), using the official
  `google-genai` Python SDK. Read the model name from .env (GEMINI_MODEL); do not hard-code
  it. Use Gemini for document reading (images and PDFs), classification, translation and
  plain-language rewriting. Ask Gemini for JSON output that matches a fixed schema for the
  medicine table and key points, and validate it with Pydantic before saving.
- Free-tier limits: wrap every Gemini call with retry + backoff on quota errors, log each
  call, and add a DEMO_CACHE=on setting that replays saved responses for the demo script so
  the live demo never depends on the quota.
- Speech to text: send Grandma's voice note to Gemini as audio (transcribe + translate to
  English in one call). Keep faster-whisper as an optional offline fallback, off by default.
  Text to speech: gTTS (zh-CN, ms, ta), with pre-recorded audio files as a demo fallback.
  All behind backend/app/services/speech.py.
- All secrets (GEMINI_API_KEY, TELEGRAM_BOT_TOKEN) only in .env; commit .env.example.

## Repository layout to create
- README.md: problem, data-backed "why", features, architecture diagram (Mermaid), what is
  real vs mocked, setup steps for Windows PowerShell, demo script, team and roles.
- docs/: problem-statement.md, data-sources.md (each statistic with its source link and
  year, 2022 onwards), architecture.md, demo-script.md, safety-and-privacy.md, survey/.
- backend/: app/main.py, app/models.py, app/db.py, app/routers/ (calendar, medications,
  reminders, messages, schemes, demo), app/services/ (ai.py, speech.py, scheduler.py,
  homage_mock.py), app/rules/schemes.py, app/seed.py, tests/, requirements.txt.
- bot/: bot.py, api_client.py, requirements.txt.
- web/: pages Today, Calendar, Records (upload photo/PDF; review screen with the original
  document on one side and the editable draft on the other, changes highlighted), Health
  summary (current medicines, allergies, conditions), Messages (translated chat with
  Grandma), Schemes, Family profile.
- sample-data/: 4 SYNTHETIC documents you generate: a polyclinic prescription (image), a
  hospital discharge summary (PDF), a follow-up memo that CHANGES one dose and STOPS one
  medicine (image), and a medicine label (image); plus one seeded family (Daniel + Grandma)
  with a current medicine list. Never real patient data.
- .github/: pull_request_template.md, ISSUE_TEMPLATE/feature.md, workflows/ci.yml
  (backend pytest + web build on every pull request).
- .gitignore (Python, Node, .env, SQLite db, audio files), .env.example, LICENSE (MIT).

## Data model (SQLModel)
Family, Senior (name, preferred_language, telegram_chat_id, profile fields),
Caregiver (name, work_hours), Appointment,
MedicalDocument (uploaded_by caregiver/senior, source web/telegram, doc_type, uploaded_at,
status draft/confirmed, summary_en, extraction JSON),
Medication (document_id, name, strength, dose_text, times, food, end_date, change_type
NEW/CHANGED/STOPPED/SAME, source_quote, status draft/confirmed/stopped),
HealthNote (kind allergy/condition/warning/test, text, source_quote, document_id),
ReminderEvent (scheduled_at, status, reply_text, reply_english, category),
Message (direction, original_text, translated_text, audio_path), SchemeMatch.

## API contract (write it in docs/architecture.md first, so the front-end can build against
## mock JSON while the back-end is still in progress)
- POST /appointments, GET /calendar, GET /calendar/clashes, POST /homage/book (mock)
- POST /documents/upload (image or PDF, from web or bot -> draft extraction; alerts the
  caregiver if the senior uploaded it), GET /documents/{id} (draft + original for review),
  POST /documents/{id}/confirm (edited table + key points -> medications, reminders,
  appointment, health notes), GET /health-summary
- GET /reminders/today, POST /demo/send-reminder-now (hidden demo button)
- POST /messages/from-senior (audio from bot), POST /messages/to-senior (text from caregiver)
- POST /schemes/check, GET /schemes/explain/{id}

## Safety rules to build in from day one
- AI never sets or changes a dose on its own; a human confirms every extracted medicine.
  Extraction copies what the document says; it never interprets, recommends or fills gaps.
  Unreadable fields stay blank and flagged. A senior's upload never creates reminders
  until the caregiver confirms it.
- The bot never diagnoses. SYMPTOM replies always alert the caregiver, and any reply
  suggesting an emergency shows "Call 995".
- Scheme eligibility comes only from the fixed rules file; show "may qualify", not "qualify".
- Store as little personal data as possible; delete uploaded photos after extraction.
- We use the Gemini free tier, where Google may use prompts to improve its products. So we
  use ONLY synthetic data, and docs/safety-and-privacy.md says a real launch would move to
  a paid tier or a provider that does not train on health data.

## What I want from you, in order
1. Create the full folder structure and every file above with minimal working code:
   backend /health, bot replying "hello" and forwarding a voice note to the backend,
   web app showing the seeded Today page from the backend.
2. Seed data and a "demo mode" so the full loop (reminder -> voice reply -> English alert ->
   caregiver reply -> Mandarin voice) can be triggered on stage without waiting for real times.
3. Write README setup steps for Windows PowerShell: create venv, install, run backend,
   run bot, run web with --host, open on a phone over the same Wi-Fi or hotspot.
4. Write docs/team-plan.md: the four roles below, which folders each person owns, the 5-day
   plan with daily goals, and a list of GitHub issues (title + owner + day) I can create.
5. Make the first commit on a branch named setup/scaffold and tell me how to open a pull
   request. Do not push to main directly.

## Team roles
- Member A – Backend + AI (Python): backend/, services/ai.py, speech.py, scheduler.
- Member B – Front-end: web/.
- Member C – Data + bot + rules (BI background): bot/, rules/schemes.py, seed and sample
  data, docs/data-sources.md, simple impact dashboard.
- Member D – Product, UI design and pitch: Figma, docs/, demo-script.md, survey of 20-30
  caregivers, pitch deck, backup demo video.

## 5-day goals (feature freeze at 6pm on Day 4)
- Day 1: scaffold merged; bot says hello; backend + DB running; survey sent out.
- Day 2: record upload (web + bot, image + PDF) -> draft -> review -> confirm -> reminders
  and health summary; dashboard reads real data.
- Day 3: reminders, voice in/out, translation (hardest day).
- Day 4: calendar + Homage mock, scheme rules, polish; deploy; record backup video.
- Day 5: rehearse the pitch, fix bugs only.
````
