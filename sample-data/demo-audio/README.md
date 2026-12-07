# Pre-recorded demo audio (fallback)

If gTTS fails on stage (no internet, rate limit), the backend plays these files instead.
Record each one in Grandma's language (Malay), save as MP3 with these exact names:

| File | What it says |
|---|---|
| `reminder.mp3` | "Nenek, sekarang masa makan ubat. Sudah makan? Sila jawab dengan suara." |
| `ack_taken.mp3` | "Baik, terima kasih Nenek!" |
| `ack_symptom.mp3` | "Saya sudah beritahu Daniel. Jika rasa sangat tidak sihat, sila telefon 995 segera." |
| `ack_other.mp3` | "Baik, saya akan beritahu Daniel." |
| `doc_received.mp3` | "Terima kasih! Daniel akan semak dokumen ini." |
| `caregiver_reply.mp3` | "Mak, saya balik pukul 7 malam. Rehat dulu, ya?" |

Set `TTS_PROVIDER=prerecorded` in `.env` to always use them.
