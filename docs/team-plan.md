# Team plan

## Roles and folders

| Member | Role | Owns | Reviews |
|---|---|---|---|
| A | Backend + AI (Python) | `backend/` (routers, `services/ai.py`, `services/speech.py`, `services/scheduler.py`) | C's bot PRs |
| B | Front-end | `web/` | D's copy and design changes |
| C | Data + bot + rules (BI) | `bot/`, `backend/app/rules/`, `backend/app/seed.py`, `sample-data/`, `docs/data-sources.md`, impact dashboard | A's backend PRs |
| D | Product, UI and pitch | Figma, `docs/` (except data-sources), `docs/demo-script.md`, survey, pitch deck, backup video | B's UI PRs |

## How we work
- `main` is protected. Every change goes on a branch (`feat/records-review`, `fix/bot-voice`) and a pull request.
- One approval needed. CI (backend tests + web build) must pass.
- Small PRs, merged the same day. Pull `main` every morning: `git pull origin main`.
- Each issue has one owner and a day. Move it across the Hackrift board.
- Stand-up at the start of each day (10 min): done, doing, blocked.
- **Feature freeze: 6pm on Day 4.** After that, bug fixes only.

## 5-day plan

| Day | Goal | A | B | C | D |
|---|---|---|---|---|---|
| 1 | Scaffold merged, everyone running it | Backend running, Gemini key works on `/health` | Web running on a phone | Bot says hello, own test bot | Survey sent, Figma screens started |
| 2 | Record → draft → confirm → reminders | Real Gemini extraction on all 4 samples | Review screen polish, PDF view | Check scheme amounts with AIC | Figma for Today + Records |
| 3 | Voice + translation (hardest day) | Voice notes in/out, classification | Chat page, alerts | Bot voice + photo flows, Tamil/Malay test | Survey results, pitch outline |
| 4 | Calendar, Homage mock, schemes, deploy | Deploy backend (Render), demo cache | Calendar + Schemes polish | Impact dashboard, data-sources checked | Record backup video by 6pm |
| 5 | Rehearse | Bug fixes only | Bug fixes only | Bug fixes only | Run the pitch 3 times |

## GitHub issues to create

| # | Title | Owner | Day |
|---|---|---|---|
| 1 | Merge scaffold PR and everyone runs backend + web + bot locally | All | 1 |
| 2 | Each member makes a test Telegram bot and a Gemini key | All | 1 |
| 3 | Gemini key works: `/health` shows `gemini` | A | 1 |
| 4 | Send the caregiver survey to 30+ people | D | 1 |
| 5 | Figma: Today, Records review, Chat screens | D | 1-2 |
| 6 | Real Gemini extraction tested on all 4 sample documents | A | 2 |
| 7 | Extraction prompt: fix any wrong field found in #6 | A | 2 |
| 8 | Records review: side-by-side on desktop, stacked on phone | B | 2 |
| 9 | Records review: validation messages (missing times) | B | 2 |
| 10 | Verify every number in `rules/scheme_config.py` with AIC | C | 2 |
| 11 | Bot: photo and PDF upload from Grandma works end to end | C | 2 |
| 12 | Voice note in → transcription + translation (Gemini audio) | A | 3 |
| 13 | Voice out with gTTS in Mandarin, Malay, Tamil | A | 3 |
| 14 | Native speakers check bot phrases in `services/i18n.py`; translate dose words ("1 tab with meals") in the reminder | C + A | 3 |
| 15 | Chat page: play audio, show category chips | B | 3 |
| 16 | Emergency alert design (Call 995) | B + D | 3 |
| 17 | Survey results summary for the pitch | D | 3 |
| 18 | Calendar: clash banner and Homage mock confirmation polish | B | 4 |
| 19 | Schemes page polish and plain-language next steps | B | 4 |
| 20 | Impact dashboard (reminders confirmed, alerts, hours saved) | C | 4 |
| 21 | Deploy backend to Render, web to Vercel; set env vars there | A | 4 |
| 22 | Rehearse with `DEMO_CACHE=on`; record pre-recorded audio | A + C | 4 |
| 23 | Record the backup demo video (before 6pm) | D | 4 |
| 24 | Final check of `docs/data-sources.md` links | C | 4 |
| 25 | Pitch deck final + 3 rehearsals | D | 5 |

## Deploy notes (Day 4)
- **Backend on Render:** Web Service, root `backend`, build `pip install -r requirements.txt`,
  start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Add the `.env` values as environment
  variables. SQLite resets on each deploy; that is fine for a demo.
- **Web on Vercel:** root `web`, set `VITE_API_URL` to the Render URL.
- **Bot:** run it on a laptop during the demo (long polling needs no public URL).
