import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, fileUrl } from "../api.js";
import { Button, Card, Chip, ErrorNote, PageHeader } from "../components/ui.jsx";
import { useAssistant } from "../components/assistant.jsx";

const ROW_STYLE = {
  NEW: "border-emerald-400 bg-emerald-50",
  CHANGED: "border-amber-400 bg-amber-50",
  STOPPED: "border-rose-400 bg-rose-50",
  SAME: "border-stone-200 bg-white",
};

export default function RecordReview() {
  const { id } = useParams();
  const [doc, setDoc] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const assistant = useAssistant();

  useEffect(() => {
    api(`/documents/${id}`)
      .then((d) => {
        setDoc(d);
        setDraft(d.draft);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error && !doc) return <ErrorNote error={error} />;
  if (!doc || !draft) return <p className="text-stone-500">Loading…</p>;
  const locked = doc.status === "confirmed" || result;

  const setMed = (i, patch) =>
    setDraft({ ...draft, medicines: draft.medicines.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const setPoint = (i, patch) =>
    setDraft({ ...draft, key_points: draft.key_points.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  const confirm = async () => {
    setError("");
    try {
      const res = await api(`/documents/${id}/confirm`, {
        method: "POST",
        body: { medicines: draft.medicines, key_points: draft.key_points, next_appointment: draft.next_appointment },
      });
      setResult(res);
      if (assistant.guide) assistant.finish(`Approved. ${res.reminders_created} reminders are set for the next 7 days.`);
    } catch (e) {
      setError(e.message);
      if (assistant.guide) assistant.finish(`I couldn't approve it: ${e.message} Please check the times on this page.`);
    }
  };

  return (
    <>
      <Link to="/records" className="text-sm text-teal-700">← Records</Link>
      <PageHeader title={`Review: ${doc.doc_type}`} back="/health-records?tab=documents" />
      {draft.summary_en && <p className="rounded-xl bg-white p-3 text-stone-700 shadow-sm">{draft.summary_en}</p>}
      {doc.error && <ErrorNote error={doc.error} />}
      {draft.unreadable && <ErrorNote error="Parts of this document could not be read. Check every field." />}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Original">
          {doc.file_url ? (
            doc.mime_type === "application/pdf" ? (
              <iframe title="original" src={fileUrl(doc.file_url)} className="h-96 w-full rounded-xl" />
            ) : (
              <img alt="Uploaded document" src={fileUrl(doc.file_url)} className="w-full rounded-xl" />
            )
          ) : (
            <p className="text-sm text-stone-500">Deleted after confirming, to protect privacy.</p>
          )}
        </Card>

        <Card title="Medicines (check each one)">
          <div className="space-y-3">
            {draft.medicines.map((m, i) => (
              <div key={i} className={`rounded-xl border-2 p-3 ${ROW_STYLE[m.change_type]}`}>
                <div className="flex items-center justify-between gap-2">
                  <input disabled={locked} className="w-full bg-transparent font-semibold" value={m.name}
                    onChange={(e) => setMed(i, { name: e.target.value })} />
                  <select disabled={locked} value={m.change_type} className="rounded-lg border bg-white p-1 text-xs"
                    onChange={(e) => setMed(i, { change_type: e.target.value })}>
                    {["NEW", "CHANGED", "STOPPED", "SAME"].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                {m.change_type !== "STOPPED" && (
                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                    <Field label="Strength" value={m.strength} disabled={locked} onChange={(v) => setMed(i, { strength: v })} />
                    <Field label="Dose" value={m.dose_text} disabled={locked} onChange={(v) => setMed(i, { dose_text: v })} />
                    <Field label="How often (as written)" value={m.frequency} disabled={locked} onChange={(v) => setMed(i, { frequency: v })} />
                    <Field label="Food" value={m.food} disabled={locked} onChange={(v) => setMed(i, { food: v })} />
                    <Field
                      label="Reminder times (e.g. 08:00, 20:00)"
                      value={(m.times || []).join(", ")}
                      disabled={locked}
                      warn={!m.times?.length}
                      onChange={(v) => setMed(i, { times: v.split(",").map((t) => t.trim()).filter(Boolean) })}
                    />
                  </div>
                )}
                {m.unreadable_fields?.length > 0 && (
                  <p className="mt-2 text-xs font-semibold text-rose-700">Could not read: {m.unreadable_fields.join(", ")}</p>
                )}
                {m.source_quote && <p className="mt-2 text-xs italic text-stone-500">From document: “{m.source_quote}”</p>}
              </div>
            ))}
            {!locked && (
              <Button variant="secondary" onClick={() =>
                setDraft({ ...draft, medicines: [...draft.medicines, { name: "", change_type: "NEW", times: [] }] })}>
                + Add medicine
              </Button>
            )}
          </div>
        </Card>
      </div>

      <Card title="Key points">
        <ul className="space-y-2">
          {draft.key_points.map((p, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">
              <Chip value={p.kind} />
              <input disabled={locked} className="w-full rounded-lg border p-1" value={p.text}
                onChange={(e) => setPoint(i, { text: e.target.value })} />
            </li>
          ))}
        </ul>
        <label className="mt-3 block text-sm">
          Next appointment
          <input disabled={locked} type="datetime-local" className="mt-1 w-full rounded-xl border p-2"
            value={draft.next_appointment || ""} onChange={(e) => setDraft({ ...draft, next_appointment: e.target.value })} />
        </label>
        {draft.next_appointment_quote && (
          <p className="mt-1 text-xs italic text-stone-500">From document: “{draft.next_appointment_quote}”</p>
        )}
      </Card>

      <ErrorNote error={error} />
      {result ? (
        <Card title="Saved ✅" className="bg-emerald-50">
          <p className="text-sm">
            Added: {result.added.join(", ") || "none"} · Changed: {result.changed.join(", ") || "none"} · Stopped:{" "}
            {result.stopped.join(", ") || "none"}
          </p>
          <p className="text-sm">{result.reminders_created} reminders scheduled for the next 7 days.</p>
          {result.appointment && <p className="text-sm">Next appointment added to the calendar.</p>}
        </Card>
      ) : (
        !locked && (
          <Button data-ai="confirm-doc" className="w-full py-3 text-base" onClick={confirm}>
            I have checked this. Confirm and start reminders
          </Button>
        )
      )}
      <p className="text-center text-xs text-stone-500">
        Carekaki copies what the document says. It does not give medical advice. Ask the doctor or pharmacist if unsure.
      </p>
    </>
  );
}

function Field({ label, value, onChange, disabled, warn }) {
  return (
    <label className="block">
      <span className={`text-xs ${warn ? "font-semibold text-rose-700" : "text-stone-500"}`}>{label}</span>
      <input disabled={disabled} className="w-full rounded-lg border bg-white p-1" value={value || ""}
        onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
