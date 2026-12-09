# Carekaki

**Ah Ma just asks. Daniel just knows.** ("Kaki" is Singlish for buddy.)

Carekaki lets Ah Ma book her GP and get medicine reminders by just talking, in her own language.
Her GP sees her week at home, and Daniel is alerted only when it matters.

Built for **Hackrift 2026** at the Singapore Institute of Technology (SIT).
Pitch deck and demo video: see the submission.

---

## The problem

- **21.4%** of Singapore citizens are 65 or older (2026). By 2035 it will be more than 1 in 4.
- **6 in 10** working caregivers give **20+ hours a week** of care (MOM, 2025).
- **87,100** people are outside the workforce because of caregiving (2024); 85.7% are women.
- **24.7%** of seniors in a 2024 Singapore study did not know their medicines had changed.
- Health apps are in English and full of menus, so many seniors hand every task to their children.

Every number, with its source and year, is in [docs/data-sources.md](docs/data-sources.md).

**Who it hurts:** Ah Ma (Siti Aminah), 81, speaks Malay and takes 4 medicines. To see her doctor,
she calls her grandson Daniel at work. He books the visit, orders her refill and checks her pills.
She feels like a burden. He worries all day.

**Our question:** how might we let seniors manage their own care by just talking, so their
working children worry less and are not needed for every task?

## How it works

1. **Ah Ma asks.** In the web app she opens **Ask Carekaki** and says what she needs, in English or
   Malay: "Saya nak jumpa doktor di klinik keluarga esok pukul sepuluh pagi."
2. **Carekaki checks and reads it back.** It finds a free time at her neighbourhood GP and asks
   "Shall I book it?". Nothing changes without her yes. Then it shows her each step on screen.
3. **The GP sees it live.** The clinic view shows the booking within seconds, with a summary of her
   week at home: what she reported, doses missed, current medicines.
4. **The note goes both ways.** The doctor's visit note goes to Daniel in English and to Ah Ma as a
   voice note in her language on Telegram.
5. **Daniel knows when it matters.** He sees what she shares in Care Circle, and gets a Telegram
   alert for missed doses or words like "chest pain".

## Features

| Who | Feature | What it does |
|---|---|---|
| Ah Ma | **Ask Carekaki** | Voice and chat assistant (English and Malay). Books, moves or cancels doctor visits, orders refills, pays bills, and approves memo changes. Asks before every change, then guides her step by step on screen. |
| Ah Ma | **Voice reminders** | Telegram voice notes at medicine time in English, Mandarin, Malay or Tamil. She answers by voice. Silence or "ok" is never a yes: it repeats every 15 minutes, 3 times, then Daniel is told. |
| Ah Ma | **Memo to medicine plan** | A photo of the doctor's memo or prescription. AI drafts the changes (NEW / CHANGED / STOPPED / SAME); a person confirms before reminders change. |
| Daniel | **Care Circle** | Ah Ma accepts Daniel as her carer and chooses what he sees: visits, medicines, records. Never her payments, NRIC or CHAS card. |
| Daniel | **Alerts** | Missed doses, symptoms, questions and emergency words reach his Telegram in English, with "call 995" for emergencies. |
| GP clinic | **Clinic view** (`/gp`) | The day as one-hour slots with 4 places each. A full hour is never offered to patients. Each Carekaki patient's week at home, if she shares it (on by default). A visit note box that sends to patient and family. |

## What is real and what is mocked

| Part | Status |
|---|---|
| Web app, backend, database, scheduler, Telegram bot | Real |
| Ask Carekaki, booking checks, GP clinic view, visit notes, alerts | Real |
| Reading memos, sorting replies, translation, voice in | Real (Gemini API). `AI_PROVIDER=mock` gives fixed answers with no key |
| Voice out | Real (gTTS) |
| Singpass login, Face ID and passcode | **Mocked**: pick a demo person; any 6 digits unlock |
| Hospital records, bills, payments, refill delivery, CHAS | **Mocked** HealthHub-style sample data; no real money moves |
| Polyclinic availability, GP phone and walk-in bookings | **Mocked** with fixed rules |
| Homage escort booking | **Mocked**: Homage has no public API |
| Kaki Family Clinic, Dr Lim and every patient | **Synthetic** |
| Clinic login for `/gp` | Not built yet: needed before any real use |

## Architecture

```mermaid
flowchart LR
    A["Ah Ma and Daniel<br/>web app (React)"] -->|HTTP| API["FastAPI backend<br/>SQLite + scheduler"]
    GP["GP clinic view<br/>/gp (React)"] -->|HTTP| API
    T["Telegram<br/>voice notes and alerts"] <--> B["Telegram bot<br/>(long polling)"]
    B -->|HTTP only| API
    API --> AI["ai.py → Gemini API"]
    API --> SP["speech.py → Gemini audio, gTTS"]
    API --> GPS["services/gp.py<br/>slots, summary, notes"]
```

More detail and the API contract: [docs/architecture.md](docs/architecture.md).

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

In Telegram, open your bot and send `/start`. That chat becomes Ah Ma's. For Daniel's alerts, open
`https://t.me/<your_bot_username>?start=caregiver` from a second Telegram account.

### 4. Web app (terminal 3)

```powershell
cd web
npm install
npm run dev -- --host
```

Open http://localhost:5173 and tap **Log in with Singpass**, then pick **Siti Aminah** (Ah Ma) or
**Daniel Tan**. The GP clinic view is at http://localhost:5173/gp (no login).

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

98 backend tests cover reminders, alerts, booking checks, the GP clinic view and translation.

---

## Demo (3 minutes)

Before recording: set `DEMO_CACHE=on` in `.env` (replays saved AI answers on stage), restart the
backend, then reset the data with `Invoke-RestMethod -Method Post http://localhost:8000/demo/reset`
and send `/start` again from both Telegram accounts.

1. Log in as **Siti Aminah**. Open **Ask Carekaki**, switch the mic to **BM** and say:
   "Saya nak jumpa doktor di klinik keluarga esok pukul sepuluh pagi." Tap **Yes, book it**.
2. On `/gp`, go to tomorrow: Siti Aminah appears in the 10:00 slot. Open her summary.
3. Write a visit note and send it. Daniel's Telegram gets it in English; Ah Ma's gets a Malay voice note.
4. From Ah Ma's Telegram, send "Saya sakit dada". Daniel gets an emergency alert at once.

## Safety and privacy

- Carekaki asks before every booking, refill or payment. Nothing changes without the senior's yes.
- AI never sets or changes a dose. A person confirms every medicine.
- The GP sees a senior's summary only if she shares it. She agrees once at setup and can turn it off.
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
