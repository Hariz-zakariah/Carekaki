# Pre-recorded demo audio (fallback)

If gTTS fails on stage (no internet, rate limit), the backend plays these files instead.
Record each one in Grandma's language (Mandarin), save as MP3 with these exact names:

| File | What it says |
|---|---|
| `reminder.mp3` | "阿嬷，现在是吃药时间。吃了吗？请用语音回答。" |
| `ack_taken.mp3` | "好的，谢谢阿嬷！" |
| `ack_symptom.mp3` | "我已经告诉 Daniel 了。如果很不舒服，请马上打995。" |
| `ack_other.mp3` | "收到了，我会告诉 Daniel。" |
| `doc_received.mp3` | "收到了！Daniel 会帮你看一看。" |
| `caregiver_reply.mp3` | "妈，我晚上七点回家。你先休息，好吗？" |

Set `TTS_PROVIDER=prerecorded` in `.env` to always use them.
