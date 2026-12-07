# Safety and privacy

## Medical safety
1. **AI never sets or changes a dose.** It copies what the document says. A person confirms
   every medicine before any reminder starts.
2. **Copy, never interpret.** Unreadable fields stay blank and are flagged; the AI must not guess.
   Every extracted item shows the exact source text.
3. **Reminder times** come from a fixed lookup table (e.g. BD = 08:00 and 20:00), not from AI,
   and the caregiver can change them.
4. **A senior's upload never creates reminders** until the caregiver confirms it.
5. **The bot never diagnoses.** Symptom replies alert the caregiver. Fixed keyword rules add an
   emergency flag on top of the AI (chest pain, breathing trouble, falls, fainting) and the app
   shows **Call 995**. The rules can only add an alert, never remove one.
6. **Scheme eligibility** comes only from `backend/app/rules/`, shown as "may qualify".
   Amounts are marked "verify with AIC".

## Privacy
- **Synthetic data only.** We use the Gemini **free tier**, where Google may use prompts to
  improve its products. Never upload a real person's medical record to this prototype.
- A real launch would move to a paid tier, or a provider that does not train on health data,
  with a data processing agreement, and follow Singapore's PDPA.
- Uploaded documents are **deleted** once the caregiver confirms the draft. Only the checked
  medicine list and notes are kept.
- Minimal profile: no NRIC, no address, no phone number stored.
- Secrets (`GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`) live only in `.env`, which git ignores.

## Known limits
- One family per install, no login (hackathon scope).
- CORS is open for phone testing; lock it down before any real use.
- Dialects (Hokkien, Cantonese, Teochew) are not supported.
- gTTS is an unofficial service and can stop working without notice.
