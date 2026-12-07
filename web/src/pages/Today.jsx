import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, fmtDay, fmtTime } from "../api.js";
import { Button, Card, Chip, ErrorNote, useApi } from "../components/ui.jsx";

export default function Today() {
  const { data, error, reload } = useApi("/today", { poll: 5000 });
  const [params] = useSearchParams();
  const demo = params.get("demo") === "1" || localStorage.getItem("carekaki-demo") === "1";

  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-stone-500">Loading…</p>;

  const markRead = (id) => api(`/alerts/${id}/read`, { method: "POST" }).then(reload);
  const taken = data.reminders.filter((r) => r.status === "taken").length;

  return (
    <>
      <div>
        <p className="text-sm text-stone-500">{fmtDay(data.date)}</p>
        <h1 className="text-2xl font-bold text-stone-900">Hi {data.caregiver.name} 👋</h1>
        <p className="text-stone-600">
          {data.senior.display_name} has taken {taken} of {data.reminders.length} medicines today.
        </p>
      </div>

      {data.alerts.map((a) => (
        <div
          key={a.id}
          className={`rounded-2xl p-4 shadow-sm ${
            a.emergency ? "bg-rose-600 text-white" : a.kind === "new_document" ? "bg-sky-50" : "bg-amber-50"
          }`}
        >
          <p className="font-medium">{a.text}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {a.emergency && (
              <a href="tel:995" className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-rose-700">
                Call 995
              </a>
            )}
            {a.link && (
              <Link to={a.link} className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
                Review now
              </Link>
            )}
            <Button variant="secondary" onClick={() => markRead(a.id)}>Dismiss</Button>
          </div>
        </div>
      ))}

      <Card title="Medicines today">
        {data.reminders.length === 0 && <p className="text-sm text-stone-500">No reminders today.</p>}
        <ul className="divide-y divide-stone-100">
          {data.reminders.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2">
              <div>
                <p className="font-medium">
                  {fmtTime(r.scheduled_at)} · {r.medication} {r.strength}
                </p>
                <p className="text-xs text-stone-500">
                  {[r.dose_text, r.food].filter(Boolean).join(", ")}
                  {r.reply_english && ` — “${r.reply_english}”`}
                </p>
              </div>
              <Chip value={r.status} />
            </li>
          ))}
        </ul>
      </Card>

      {data.drafts_to_review.length > 0 && (
        <Card title="Records to review">
          {data.drafts_to_review.map((d) => (
            <Link key={d.id} to={`/records/${d.id}`} className="block py-1 text-teal-700 underline">
              {d.doc_type} (sent by {d.uploaded_by})
            </Link>
          ))}
        </Card>
      )}

      {data.next_appointment && (
        <Card title="Next appointment">
          <p className="font-medium">{data.next_appointment.title}</p>
          <p className="text-sm text-stone-600">
            {fmtDay(data.next_appointment.starts_at)}, {fmtTime(data.next_appointment.starts_at)}
          </p>
          <Link to="/calendar" className="text-sm text-teal-700 underline">Open calendar</Link>
        </Card>
      )}

      {demo && <DemoPanel onDone={reload} />}
    </>
  );
}

function DemoPanel({ onDone }) {
  const [reply, setReply] = useState("Saya dah makan ubat, tapi kepala rasa pening sikit.");
  const [status, setStatus] = useState("");
  const run = (label, fn) => async () => {
    setStatus(`${label}…`);
    try {
      await fn();
      setStatus(`${label}: done`);
      onDone();
    } catch (e) {
      setStatus(`${label}: ${e.message}`);
    }
  };
  return (
    <Card title="Demo controls" className="border-2 border-dashed border-teal-600">
      <div className="space-y-2">
        <Button className="w-full" onClick={run("Send reminder", () => api("/demo/send-reminder-now", { method: "POST" }))}>
          1. Send Grandma a reminder now
        </Button>
        <input
          className="w-full rounded-xl border border-stone-300 p-2"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
        />
        <Button
          variant="secondary"
          className="w-full"
          onClick={run("Simulate reply", () => api("/demo/simulate-reply", { method: "POST", body: { text: reply } }))}
        >
          2. Simulate Grandma's reply (backup for Telegram)
        </Button>
        <Button
          variant="secondary"
          className="w-full"
          onClick={run("Missed dose", () => api("/demo/time-travel-missed", { method: "POST" }))}
        >
          Show a missed-dose alert
        </Button>
        <Button variant="danger" className="w-full" onClick={run("Reset", () => api("/demo/reset", { method: "POST" }))}>
          Reset demo data
        </Button>
        {status && <p className="text-sm text-stone-600">{status}</p>}
      </div>
    </Card>
  );
}
