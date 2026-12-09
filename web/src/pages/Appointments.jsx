// Appointments, HealthHub-style: queue number, reschedule, cancel. New bookings go through
// Ask Carekaki or the Calendar page.
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDay, fmtTime } from "../api.js";
import { Button, Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";
import { useAssistant } from "../components/assistant.jsx";

function AppointmentCard({ a, onChange }) {
  const [mode, setMode] = useState(null); // null | "move" | "cancel"
  const [when, setWhen] = useState(a.starts_at.slice(0, 16));
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState("");

  const register = async () => {
    setError("");
    try {
      await api(`/appointments/${a.id}/register`, { method: "POST" });
      onChange();
    } catch (e) {
      setError(e.message);
    }
  };
  const move = async (to = when) => {
    setError("");
    const res = await api(`/appointments/${a.id}`, { method: "PATCH", body: { starts_at: to } }).catch((e) => setError(e.message));
    if (!res) return;
    if (res.ok) {
      setMode(null);
      setMsg(null);
      onChange();
    } else setMsg(res);
  };
  const cancel = async () => {
    await api(`/appointments/${a.id}`, { method: "DELETE" });
    onChange();
  };

  return (
    <Card>
      <div className="flex gap-3">
        <div className="w-14 flex-none rounded-xl bg-brand-soft py-1.5 text-center">
          <p className="text-[11px] font-bold uppercase text-brand">{new Date(a.starts_at).toLocaleDateString("en-SG", { month: "short" })}</p>
          <p className="text-xl font-extrabold">{new Date(a.starts_at).getDate()}</p>
        </div>
        <div className="flex-1">
          <p className="font-bold">{a.title}</p>
          <p className="text-sm text-muted">
            {fmtDay(a.starts_at)}, {fmtTime(a.starts_at)}
            {a.location && ` · ${a.location}`}
          </p>
        </div>
      </div>

      {a.queue ? (
        <div data-ai={`queue-${a.id}`} className="mt-3 rounded-xl bg-brand p-3 text-white">
          <p className="text-xs font-bold uppercase opacity-90">Your queue number</p>
          <p className="text-3xl font-extrabold tracking-wide">{a.queue.queue_no}</p>
          <p className="text-sm">
            {a.queue.room} · {a.queue.people_ahead} people ahead · go to {a.queue.report_to}
          </p>
        </div>
      ) : null}

      {mode === "move" && (
        <div className="mt-3 space-y-2">
          <label className="block text-sm font-semibold">
            New date and time
            <input type="datetime-local" className="mt-1 w-full rounded-xl border border-line p-2" value={when} onChange={(e) => setWhen(e.target.value)} />
          </label>
          {msg && (
            <div className="rounded-xl bg-amber-50 p-3 text-sm">
              <p className="font-semibold text-amber-900">{msg.reason}</p>
              <p className="mt-1 text-amber-900">Free times nearby:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {msg.suggestions.map((s) => (
                  <button key={s} onClick={() => move(s)} className="min-h-10 rounded-full border-[1.5px] border-brand px-3 text-sm font-bold text-brand">
                    {fmtDay(s)}, {fmtTime(s)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <Button onClick={() => move()}>Move it</Button>
            <Button variant="secondary" onClick={() => setMode(null)}>Back</Button>
          </div>
        </div>
      )}

      {mode === "cancel" && (
        <div className="mt-3 space-y-2 rounded-xl bg-rose-50 p-3">
          <p className="text-sm font-semibold text-rose-800">Cancel this appointment?</p>
          <div className="flex gap-2">
            <Button variant="danger" onClick={cancel}>Yes, cancel</Button>
            <Button variant="secondary" onClick={() => setMode(null)}>Keep it</Button>
          </div>
        </div>
      )}

      {!mode && (
        <div className="mt-3 flex flex-wrap gap-2">
          {!a.queue && a.can_register && (
            <Button data-ai={`register-${a.id}`} onClick={register}>Get queue number</Button>
          )}
          <Button variant="secondary" onClick={() => setMode("move")}>Reschedule</Button>
          <Button variant="secondary" onClick={() => setMode("cancel")}>Cancel</Button>
        </div>
      )}
      {!a.queue && !a.can_register && <p className="mt-2 text-xs text-muted">Queue registration opens 2 days before.</p>}
      <ErrorNote error={error} />
    </Card>
  );
}

export default function Appointments() {
  const { data, error, reload } = useApi("/appointments/upcoming", { poll: 5000 });
  const assistant = useAssistant();
  return (
    <>
      <PageHeader title="Appointments" back="/services" />
      <ErrorNote error={error} />
      <section className="space-y-2 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
        <h2 className="font-bold">Book a visit</h2>
        <p className="text-sm text-muted">Carekaki suggests the clinic you go to most or the nearest one, and checks the time is free.</p>
        <Button
          className="w-full"
          onClick={() => {
            assistant.setOpen(true);
            assistant.handle("Book a doctor");
          }}
        >
          Book with Ask Carekaki
        </Button>
        <Link to="/calendar" className="flex min-h-11 items-center justify-center rounded-full border border-line text-sm font-bold">
          Fill in the form myself · calendar view
        </Link>
      </section>
      <h2 className="pt-1 font-bold">Upcoming</h2>
      {data && data.length === 0 && <p className="text-muted">No upcoming appointments.</p>}
      {(data || []).map((a) => (
        <AppointmentCard key={a.id} a={a} onChange={reload} />
      ))}
    </>
  );
}
