// Appointments, HealthHub-style: queue number, reschedule, cancel. New bookings go through
// Ask Carekaki or the Calendar page. A booking at her GP shows the clinic's answer (waiting,
// accepted, moved, cancelled), and "From your doctor" lists the visit notes and papers.
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDay, fmtTime, openFile } from "../api.js";
import { Button, Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";
import { useAssistant } from "../components/assistant.jsx";
import { useDemo } from "../components/demoState.js";

// What her GP clinic said about the booking.
function ClinicAnswer({ a }) {
  const clinic = a.location || "The clinic";
  const answers = {
    requested: ["bg-amber-50 text-amber-900", `Waiting for ${clinic} to accept`],
    accepted: ["bg-brand-soft text-brand", `Accepted by ${clinic}`],
    moved: ["bg-sky-50 text-sky-900", `${clinic} moved this to ${fmtDay(a.starts_at)}, ${fmtTime(a.starts_at)}${a.clinic_message ? `. ${a.clinic_message}` : ""}`],
    cancelled: ["bg-rose-50 text-rose-800", `Cancelled by ${clinic}${a.clinic_message ? `: ${a.clinic_message}` : ""}`],
    seen: ["bg-emerald-50 text-emerald-800", "Visited. The doctor's note is below."],
  };
  const answer = answers[a.clinic_status];
  if (!answer) return null;
  return <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-semibold ${answer[0]}`}>{answer[1]}</p>;
}

function AppointmentCard({ a, onChange }) {
  const [mode, setMode] = useState(null); // null | "move" | "cancel"
  const [when, setWhen] = useState(a.starts_at.slice(0, 16));
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState("");
  const done = a.clinic_status === "cancelled" || a.clinic_status === "seen";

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

      <ClinicAnswer a={a} />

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

      {!mode && !done && (
        <div className="mt-3 flex flex-wrap gap-2">
          {!a.queue && a.can_register && a.clinic_status !== "requested" && (
            <Button data-ai={`register-${a.id}`} onClick={register}>Get queue number</Button>
          )}
          <Button variant="secondary" onClick={() => setMode("move")}>Reschedule</Button>
          <Button variant="secondary" onClick={() => setMode("cancel")}>Cancel</Button>
        </div>
      )}
      {!done && !a.queue && !a.can_register && <p className="mt-2 text-xs text-muted">Queue registration opens 2 days before.</p>}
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
      <FromYourDoctor />
    </>
  );
}

// Visit notes and papers (MC, memo...) her GP sent after a visit.
function FromYourDoctor() {
  const { data } = useApi("/visits", { poll: 5000 });
  const { proxy, nickname } = useDemo();
  const [error, setError] = useState("");
  if (!data || data.length === 0) return null;
  return (
    <section className="space-y-2 pt-1">
      <h2 className="font-bold">{proxy ? `From ${nickname}'s doctor` : "From your doctor"}</h2>
      {data.map((v) => (
        <Card key={v.id}>
          <p className="text-sm text-muted">
            {fmtDay(v.at)} · {v.doctor}, {v.clinic}
          </p>
          {v.private ? (
            <p className="mt-1 text-sm">
              {nickname} keeps her doctor's notes and papers private{v.papers_private ? ` (${v.papers_private} paper${v.papers_private > 1 ? "s" : ""})` : ""}.
            </p>
          ) : (
            <>
              <p className="mt-1 font-semibold">{v.text}</p>
              {v.papers.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {v.papers.map((paper) => (
                    <button
                      key={paper.id}
                      onClick={() => openFile(paper.url).catch((e) => setError(e.message))}
                      className="min-h-10 rounded-full border-[1.5px] border-brand px-3 text-sm font-bold text-brand"
                    >
                      Open {paper.kind}
                    </button>
                  ))}
                </div>
              )}
              {proxy && v.papers.length > 0 && <p className="mt-2 text-xs text-muted">{nickname} shares her doctor's papers with you.</p>}
            </>
          )}
        </Card>
      ))}
      <ErrorNote error={error} />
    </section>
  );
}
