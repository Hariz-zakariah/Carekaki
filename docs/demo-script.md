# Demo script (3 minutes)

**Before going on stage**
- [ ] `.env`: `DEMO_CACHE=on` (rehearse once with it on so every AI answer is saved).
- [ ] Backend, bot and web are running; phone is on the same Wi-Fi or hotspot.
- [ ] Press **Reset demo data** (Today page, `?demo=1`). Grandma's phone sends `/start` again.
- [ ] Pre-recorded audio is in `sample-data/demo-audio/` in case gTTS fails.
- [ ] Backup video is on the laptop desktop.

| Time | Screen | Say | If it fails |
|---|---|---|---|
| 0:00 | Slide | "Daniel works full time. His mum, 81, speaks Malay and takes 4 medicines. Last week her doctor changed them." | |
| 0:20 | Web → Records → upload `followup-memo.png` | "Daniel snaps the doctor's memo. Carekaki copies out every medicine, and flags what changed." Point at **CHANGED** Metformin and **STOPPED** Aspirin, and the source text under each. | `DEMO_CACHE=on` replays the saved answer. Or `AI_PROVIDER=mock`. |
| 0:50 | Confirm | "Nothing happens until Daniel checks it. AI never sets a dose." | |
| 1:00 | Today → **Send reminder now** | "8am. Grandma's phone." Play the Malay voice note. | Use the pre-recorded MP3. |
| 1:20 | Grandma's phone: voice reply | "Saya dah makan ubat, tapi kepala rasa pening sikit." | Today → **Simulate reply** with the same text. |
| 1:35 | Daniel's Today page | "Daniel sees it in English, instantly: she took it, but she's dizzy." | |
| 1:50 | Chat: type "I will come home at 7pm." | "He types English. She hears Malay." Play it. | |
| 2:10 | Calendar | "Tuesday's review clashes with his work. One tap: a Homage escort." (Say it is a mock.) | |
| 2:30 | Schemes | "And the Home Caregiving Grant she may qualify for, in plain steps." | |
| 2:45 | Slide | Impact: survey numbers, hours saved, "Your caregiving kaki, for life." | |

**Judge questions to prepare**
- What if the AI reads the document wrong? → Draft only, source text shown, a person confirms.
- What about dialects? → Out of scope for now; Mandarin, Malay, Tamil, English supported.
- Privacy? → Synthetic data only, files deleted after confirming, paid tier for real data.
- Business model? → Partner with Homage; families or agencies pay for the escort and care plan.
