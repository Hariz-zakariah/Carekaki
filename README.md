# Carekaki

**Your caregiving kaki, for life.** ("Kaki" is Singlish for buddy.)

Carekaki is a voice-first, multilingual care companion for families looking after an elderly
parent in Singapore. The caregiver uses a simple mobile web app in English. The senior uses
only Telegram voice notes, in her own language. No new app to learn.

Built for **Hackrift** at the Singapore Institute of Technology (SIT).

---

## The problem

- **21.4%** of Singapore citizens are 65 or older (2026). By 2035 it will be more than 1 in 4.
- **6 in 10** working caregivers give **20+ hours a week** of care (MOM, 2025).
- **87,100** people are outside the workforce because of caregiving (2024); 85.7% are women.
- **24.7%** of seniors in a 2024 Singapore study did not know their medicines had changed.
- Seniors and their children often do not share a first language, and many seniors find apps hard.

Every number, with its source and year, is in [docs/data-sources.md](docs/data-sources.md).

**Who it hurts:** "Daniel", 38, works full time and reads English. His mother, "Grandma", 81,
speaks Malay, takes 4 medicines, and just had her prescription changed. Daniel cannot be
there every hour. Carekaki can: in Grandma's language, by voice.

## Features

| # | Feature | What it does |
|---|---|---|
| 1 | **Care calendar** | One family calendar for visits, medicines and tasks. If a visit clashes with Daniel's work hours, offer "Book a Homage escort" (**mocked**). |
| 2 | **Record → plan → reminders** | Daniel (web) or Grandma (Telegram) uploads a prescription, discharge summary, memo or label. AI copies out the medicines and key points as a **draft**, marked NEW / CHANGED / STOPPED / SAME. Daniel checks it next to the original and confirms. Only then do reminders start. |
| 3 | **Voice first** | At reminder time Grandma gets a voice note in Mandarin. She replies by voice. AI sorts the reply: TAKEN / NOT_TAKEN / SYMPTOM / QUESTION. A symptom alerts Daniel. |
| 4 | **Two-way translation** | Grandma's replies appear in English. Daniel types English; Grandma hears Mandarin, Malay or Tamil. |
| 5 | **Scheme prompts** | Fixed, hand-written rules (not AI) show schemes the family *may* qualify for, such as the Home Caregiving Grant. AI only rewrites the next steps in plain words. |

## What is real and what is mocked

| Part | Status |
|---|---|
| Web app, backend, database, reminders, Telegram bot | Real |
| Reading documents, sorting replies, translation | Real (Gemini API, free tier). `AI_PROVIDER=mock` gives fixed answers with no key |
| Voice in | Real (Gemini). Offline faster-whisper fallback is optional |
| Voice out | Real (gTTS). Pre-recorded fallback for the demo |
| Homage escort booking | **Mocked**: Homage has no public API |
| Scheme amounts | Fixed config file, **must be verified with AIC before the demo** |
| Patient data | **Synthetic only** |

## Architecture

```mermaid
flowchart LR
    D["Daniel<br/>web app (React)"] -->|HTTP| API["FastAPI backend<br/>SQLite + scheduler"]
    G["Grandma<br/>Telegram voice notes"] <--> B["Telegram bot<br/>(long polling)"]
    B -->|HTTP only| API
    API --> AI["ai.py → Gemini API"]
    API --> SP["speech.py → Gemini audio, gTTS"]
    API --> R["rules/schemes.py<br/>fixed rules"]
    API --> H["homage_mock.py<br/>(mocked)"]
```

More detail and the full API contract: [docs/architecture.md](docs/architecture.md).

---

## Setup (Windows PowerShell)

You need **Python 3.11+**, **Node.js 20+** and **Git**. Check them with:

```powershell
python --version; node -v; git --version
```

### 1. Get the code and your keys

```powershell
git clone https://github.com/Hariz-zakariah/Carekaki.git
cd Carekaki
copy .env.example .env
```

Open `.env` and fill in:
- `GEMINI_API_KEY` and `GEMINI_MODEL`: from [Google AI Studio](https://aistudio.google.com) → **Get API key**. Use the current model name shown there. Leave both empty to run with fixed sample answers (`mock`).
- `TELEGRAM_BOT_TOKEN`: from **@BotFather** in Telegram (`/newbot`). Each developer should make their **own test bot**: two people running the same token get a `Conflict` error.

**Never commit `.env`.** Never paste keys into chat or screenshots.

### 2. Backend (terminal 1)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0
```

Open http://localhost:8000/docs to try every endpoint. The demo family is created on first run.

If PowerShell blocks `Activate.ps1`, run this once:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### 3. Telegram bot (terminal 2)

```powershell
cd bot
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python bot.py
```

In Telegram, open your bot and send `/start`. It replies "hello" and links that chat as Grandma.

### 4. Web app (terminal 3)

```powershell
cd web
npm install
npm run dev -- --host
```

Open http://localhost:5173.

### 5. Open it on your phone

1. Put the phone and laptop on the **same Wi-Fi** (or the laptop on the phone's hotspot).
2. Find the laptop's IP: run `ipconfig` and look for **IPv4 Address**, e.g. `192.168.1.23`.
3. On the phone, open `http://192.168.1.23:5173`.
4. If it does not load, allow Python and Node through Windows Firewall (Private networks).

### Tests

```powershell
cd backend
pytest -q
```

---

## Demo script (3 minutes)

Full version with fallbacks: [docs/demo-script.md](docs/demo-script.md).

1. **Today page** with `?demo=1` (or Family → Demo mode on).
2. **Records → upload `sample-data/followup-memo.png`.** Show Metformin CHANGED and Aspirin STOPPED, each with its source text. Confirm.
3. **Send reminder now.** Grandma's phone plays a Malay voice note.
4. **Grandma replies by voice:** "Saya dah makan ubat, tapi kepala rasa pening sikit." ("I have taken my medicine, but my head feels a bit dizzy.").
5. **Daniel's Today page** shows the alert in English. He replies "I will come home at 7pm." Grandma hears it in Malay.
6. **Calendar:** the Tuesday 10am review clashes with work, so tap **Book a Homage escort** (mocked).
7. **Schemes:** "may qualify" for the Home Caregiving Grant, with plain next steps.

## Safety and privacy

- AI never sets or changes a dose. A person confirms every medicine.
- The bot never diagnoses. Symptoms alert the caregiver; emergency words show **Call 995**.
- Scheme eligibility comes only from fixed rules, shown as "may qualify".
- Uploaded documents are deleted after confirmation. Only synthetic data is used.

Details: [docs/safety-and-privacy.md](docs/safety-and-privacy.md).

## Team

| Member | Role | Owns |
|---|---|---|
| A | Backend + AI | `backend/`, `ai.py`, `speech.py`, scheduler |
| B | Front-end | `web/` |
| C | Data + bot + rules | `bot/`, `rules/`, `sample-data/`, `docs/data-sources.md` |
| D | Product, UI, pitch | Figma, `docs/`, survey, pitch deck, backup video |

Plan, daily goals and the issue list: [docs/team-plan.md](docs/team-plan.md).

## Licence

MIT. See [LICENSE](LICENSE).
