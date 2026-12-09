// GP clinic view: what the neighbourhood GP sees on the clinic computer.
// - The day as one-hour slots with a limit per slot, so the waiting room never overflows.
//   Every booked patient is listed by name. Phone and counter bookings are made-up patients (demo).
// - A new Carekaki booking waits for the clinic: accept it, move it to a free slot, or cancel it.
//   The patient (in her language) and her caregiver are told straight away.
// - Each Carekaki patient has a short summary of her week at home.
// - After the visit: mark her seen, add papers (MC, memo...) and a note, and send. Her caregiver
//   gets them only if she allows it; the page says who the caregiver is, or "—" if none.
// Opens at /gp without the patient login (a real clinic login comes before any launch).
import { useEffect, useRef, useState } from "react";
import { api, fmtDay, fmtTime, fileUrl } from "../api.js";
import { Button, Chip, ErrorNote } from "../components/ui.jsx";

const iso = (d) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};
const addDays = (day, n) => {
  const d = new Date(`${day}T00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const longDay = (day) =>
  new Date(`${day}T00:00`).toLocaleDateString("en-SG", { weekday: "long", day: "numeric", month: "long" });
const shortDate = (at) => new Date(at).toLocaleDateString("en-SG", { day: "numeric", month: "short" });
const panel = "rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(23,48,45,0.08)]";

const STATUS = {
  requested: { label: "New request", cls: "bg-amber-100 text-amber-900" },
  accepted: { label: "Accepted", cls: "bg-brand-soft text-brand" },
  moved: { label: "Moved here", cls: "bg-sky-100 text-sky-900" },
  seen: { label: "Seen", cls: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "Cancelled", cls: "bg-stone-200 text-stone-700" },
};
function Status({ status }) {
  const s = STATUS[status];
  if (!s) return null;
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${s.cls}`}>{s.label}</span>;
}

export default function GpClinic() {
  const [day, setDay] = useState(iso(new Date()));
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(null);
  const [tick, setTick] = useState(0); // bump to reload the day straight after an action

  // Poll, so a booking Ah Ma makes by voice appears here within seconds.
  useEffect(() => {
    let live = true;
    const load = () =>
      api(`/gp/day?day=${day}`)
        .then((d) => {
          if (!live) return;
          setData(d);
          setError("");
        })
        .catch((e) => live && setError(`${e.message}`));
    load();
    const id = setInterval(load, 5000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [day, tick]);

  return (
    <div className="min-h-screen bg-mist text-ink">
      <header className="bg-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4">
          <div className="flex-1">
            <p className="text-xs font-bold uppercase tracking-wider text-gold">Carekaki for clinics</p>
            <h1 className="text-2xl font-extrabold">{data?.clinic || "Kaki Family Clinic"}</h1>
            <p className="text-sm text-night-text">{data?.doctor || "Dr Lim"} · Clinic view</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day">
              ‹
            </Button>
            <Button variant="secondary" onClick={() => setDay(iso(new Date()))}>
              Today
            </Button>
            <Button variant="secondary" onClick={() => setDay(addDays(day, 1))} aria-label="Next day">
              ›
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 p-6 lg:grid-cols-[1fr_1.1fr]">
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-extrabold">{longDay(day)}</h2>
            {data?.open && (
              <p className="text-sm text-muted">
                {data.requests > 0 && <span className="mr-1 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-900">{data.requests} new request{data.requests > 1 ? "s" : ""}</span>}
                {data.carekaki_patients} through Carekaki · {data.slots[0]?.capacity} places an hour
              </p>
            )}
          </div>
          <ErrorNote error={error} />
          {data && !data.open && <p className="rounded-2xl bg-white p-4 text-muted">The clinic is closed on this day.</p>}
          {data?.open && data.slots.map((slot) => <Slot key={slot.at} slot={slot} picked={picked} onPick={setPicked} />)}
        </section>

        <section className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto">
          {picked ? (
            <Patient key={picked} id={picked} onChange={() => setTick((t) => t + 1)} onMovedTo={(at) => setDay(at.slice(0, 10))} />
          ) : (
            <div className={`${panel} text-muted`}>
              <p className="text-lg font-bold text-ink">Pick a patient</p>
              <p className="mt-1">
                Patients who book through Carekaki show here with a summary of their week at home: medicines, doses missed,
                and anything they told Carekaki, in English. Accept, move or cancel new requests, and after the visit send
                your note and papers.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function Slot({ slot, picked, onPick }) {
  const free = slot.capacity - slot.booked;
  const empty = slot.booked === 0;
  return (
    <div className={`rounded-2xl p-4 ${empty ? "bg-white/60" : "bg-white shadow-[0_1px_2px_rgba(23,48,45,0.08)]"}`}>
      <div className="flex items-center gap-3">
        <p className={`w-24 whitespace-nowrap text-lg font-extrabold ${empty ? "text-muted" : ""}`}>{fmtTime(slot.at)}</p>
        {!empty && (
          <p className="text-sm text-muted">
            {slot.booked} of {slot.capacity} booked
          </p>
        )}
        <p className={`ml-auto text-sm font-bold ${slot.full ? "text-rose-700" : "text-muted"}`}>{slot.full ? "Full" : `${free} free`}</p>
      </div>
      {!empty && (
        <ul className="mt-3 space-y-1.5">
          {slot.patients.map((p) => (
            <li key={p.appointment_id}>
              <button
                onClick={() => onPick(p.appointment_id)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                  picked === p.appointment_id ? "border-brand bg-brand-soft" : p.status === "requested" ? "border-amber-300 bg-amber-50 hover:bg-amber-100" : "border-line hover:bg-mist"
                }`}
              >
                <span className="flex-1">
                  <span className="font-bold">{p.name}</span>
                  {p.age ? <span className="text-muted">, {p.age}</span> : null}
                  <span className="block text-sm text-muted">
                    {fmtTime(p.at)} · {p.reason} · booked through Carekaki
                  </span>
                </span>
                <Status status={p.status} />
                {!p.shared && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-600">No summary</span>}
              </button>
            </li>
          ))}
          {(Array.isArray(slot.others) ? slot.others : []).map((o, i) => (
            <li key={i} className="flex items-center gap-3 rounded-xl px-3 py-1.5">
              <span className="flex-1">
                <span className="font-semibold">{o.name}</span>
                <span className="text-muted">, {o.age}</span>
                <span className="block text-sm text-muted">
                  {o.reason} · booked {o.booked_by === "phone" ? "by phone" : "at the counter"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Patient({ id, onChange, onMovedTo }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState(null); // null | "move" | "cancel"
  const [tab, setTab] = useState(null); // "summary" | "after"; null = pick by status

  const load = () =>
    api(`/gp/appointments/${id}`)
      .then(setP)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (path, body) => {
    setError("");
    try {
      const res = await api(`/gp/appointments/${id}/${path}`, { method: "POST", body });
      setMode(null);
      await load();
      onChange();
      return res;
    } catch (e) {
      setError(e.message);
    }
  };

  if (!p) return <ErrorNote error={error} />;
  const first = p.name.split(" ")[0];
  const shown = tab || (p.status === "seen" ? "after" : "summary");
  const open = p.status !== "cancelled" && p.status !== "seen";

  return (
    <div className={`${panel} space-y-4`}>
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <p className="text-sm text-muted">
            {fmtDay(p.at)}, {fmtTime(p.at)} · {p.reason}
          </p>
          <h2 className="text-2xl font-extrabold">
            {p.name}
            {p.age ? `, ${p.age}` : ""}
          </h2>
          <p className="text-sm text-muted">
            Speaks {p.language} · Caregiver: <span className="font-semibold text-ink">{p.caregiver || "—"}</span>
          </p>
        </div>
        <Status status={p.status} />
      </div>

      {p.status === "requested" && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
          <p className="font-bold text-amber-900">New booking request from Carekaki</p>
          <p className="text-sm text-amber-900">
            Accept it, or move it to a free slot. {first} and {p.caregiver || "her family"} are told straight away.
          </p>
        </div>
      )}
      {p.status === "moved" && p.message && <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">You moved this visit: {p.message}</p>}
      {p.status === "cancelled" && (
        <p className="rounded-xl bg-stone-100 p-3 text-sm text-stone-700">
          Cancelled{p.message ? `: ${p.message}` : ""}. {first} and her family were told.
        </p>
      )}

      {open && !mode && (
        <div className="flex flex-wrap gap-2">
          {p.status === "requested" ? (
            <Button onClick={() => act("accept")}>Accept</Button>
          ) : (
            <Button onClick={async () => (await act("seen")) && setTab("after")}>Mark as seen</Button>
          )}
          <Button variant="secondary" onClick={() => setMode("move")}>
            Move to another slot
          </Button>
          <Button variant="secondary" onClick={() => setMode("cancel")}>
            Cancel booking
          </Button>
        </div>
      )}
      {mode === "move" && (
        <MovePanel
          id={id}
          onBack={() => setMode(null)}
          onMove={async (at, message) => {
            if (await act("move", { starts_at: at, message })) onMovedTo(at);
          }}
        />
      )}
      {mode === "cancel" && <CancelPanel onBack={() => setMode(null)} onCancel={(reason) => act("cancel", { reason })} />}
      <ErrorNote error={error} />

      {p.status === "seen" && (
        <div className="flex gap-1 rounded-full bg-mist p-1" role="tablist">
          {[
            ["after", "After the visit"],
            ["summary", "Home summary"],
          ].map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={shown === key}
              onClick={() => setTab(key)}
              className={`flex-1 rounded-full py-2 text-sm font-bold ${shown === key ? "bg-white shadow" : "text-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {shown === "after" ? <AfterVisit p={p} reload={load} onSent={onChange} /> : <Summary p={p} />}
    </div>
  );
}

function MovePanel({ id, onBack, onMove }) {
  const [slots, setSlots] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api(`/gp/appointments/${id}/free-slots`)
      .then((d) => setSlots(d.slots))
      .catch((e) => setError(e.message));
  }, [id]);
  return (
    <div className="space-y-3 rounded-xl bg-mist p-3">
      <p className="font-bold">Move to a free slot</p>
      <input
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={200}
        placeholder="Reason for the patient (optional), e.g. Doctor is running late"
        className="w-full rounded-xl border border-line bg-white p-2 text-sm"
      />
      {slots === null ? (
        <p className="text-sm text-muted">Finding free slots...</p>
      ) : slots.length === 0 ? (
        <p className="text-sm text-muted">No free slots in the next 2 weeks.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {slots.map((s, i) => (
            <button
              key={s}
              onClick={() => onMove(s, message.trim())}
              className={`min-h-10 rounded-full border-[1.5px] px-3 text-sm font-bold ${i === 0 ? "border-brand bg-brand text-white" : "border-brand text-brand"}`}
            >
              {i === 0 ? "Next free: " : ""}
              {fmtDay(s)}, {fmtTime(s)}
            </button>
          ))}
        </div>
      )}
      <ErrorNote error={error} />
      <Button variant="secondary" onClick={onBack}>
        Back
      </Button>
    </div>
  );
}

const CANCEL_REASONS = ["Dr Lim is on leave", "The clinic is closed that day", "Please go to the polyclinic for this"];

function CancelPanel({ onBack, onCancel }) {
  const [reason, setReason] = useState("");
  return (
    <div className="space-y-3 rounded-xl bg-rose-50 p-3">
      <p className="font-bold text-rose-800">Cancel this booking?</p>
      <div className="flex flex-wrap gap-2">
        {CANCEL_REASONS.map((r) => (
          <button key={r} onClick={() => setReason(r)} className="rounded-full border border-rose-300 bg-white px-3 py-1 text-sm">
            {r}
          </button>
        ))}
      </div>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={200}
        placeholder="Reason the patient will see"
        className="w-full rounded-xl border border-line bg-white p-2 text-sm"
      />
      <div className="flex gap-2">
        <Button variant="danger" disabled={!reason.trim()} onClick={() => onCancel(reason.trim())}>
          Yes, cancel and tell her
        </Button>
        <Button variant="secondary" onClick={onBack}>
          Keep it
        </Button>
      </div>
    </div>
  );
}

const PAPER_KINDS = ["MC", "Referral letter", "Prescription", "Lab result", "Memo", "Other"];

function AfterVisit({ p, reload, onSent }) {
  const [kind, setKind] = useState("MC");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const input = useRef(null);
  const first = p.name.split(" ")[0];
  const unsent = p.papers.filter((x) => !x.sent);
  const sentPapers = p.papers.filter((x) => x.sent);

  const add = async (file) => {
    if (!file) return;
    setError("");
    setBusy(true);
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    try {
      await api(`/gp/appointments/${p.appointment_id}/papers`, { method: "POST", form });
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  const remove = async (paperId) => {
    await api(`/gp/appointments/${p.appointment_id}/papers/${paperId}`, { method: "DELETE" }).catch((e) => setError(e.message));
    reload();
  };
  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api(`/gp/appointments/${p.appointment_id}/note`, { method: "POST", body: { text: note } });
      const both = res.sent_to.includes("caregiver");
      setSent(`Sent to ${first} on Telegram in ${p.language}${both ? `, and to ${p.caregiver} in English` : ""}.`);
      setNote("");
      await reload();
      onSent();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Block title="Who gets this">
        <ul className="divide-y divide-line rounded-xl border border-line">
          <li className="flex items-center gap-3 p-3">
            <span className="w-24 text-sm text-muted">Patient</span>
            <span className="flex-1 font-bold">{p.name}</span>
            <span className="text-sm text-emerald-700">✓ Telegram in {p.language} and the app</span>
          </li>
          <li className="flex items-center gap-3 p-3">
            <span className="w-24 text-sm text-muted">Caregiver</span>
            <span className="flex-1 font-bold">{p.caregiver || "—"}</span>
            {p.caregiver ? (
              p.papers_to_caregiver ? (
                <span className="text-sm text-emerald-700">✓ {first} allows copies</span>
              ) : (
                <span className="text-sm text-rose-700">✗ {first} keeps these private</span>
              )
            ) : (
              <span className="text-sm text-muted">No caregiver</span>
            )}
          </li>
        </ul>
      </Block>

      <Block title="Papers">
        {unsent.length > 0 && (
          <ul className="mb-2 space-y-1.5">
            {unsent.map((x) => (
              <li key={x.id} className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2 text-sm">
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold">{x.kind}</span>
                <a href={fileUrl(`/gp/papers/${x.id}/file`)} target="_blank" rel="noreferrer" className="flex-1 truncate underline">
                  {x.filename}
                </a>
                <button onClick={() => remove(x.id)} className="text-xs font-bold text-rose-700">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="min-h-11 rounded-full border border-line bg-white px-3 text-sm font-bold" aria-label="Type of paper">
            {PAPER_KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <input ref={input} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => add(e.target.files[0])} />
          <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
            + Upload {kind}
          </Button>
          <span className="text-xs text-muted">PDF or photo, up to 10 MB</span>
        </div>
      </Block>

      <Block title="Visit note">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="e.g. Mild flu. Rest 3 days, drink more water. Come back if fever lasts."
          className="w-full rounded-xl border border-line p-3"
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button onClick={send} disabled={busy || (!note.trim() && unsent.length === 0)}>
            {busy ? "Sending..." : p.caregiver && p.papers_to_caregiver ? `Send to ${first} and ${p.caregiver}` : `Send to ${first}`}
          </Button>
          {sent && <p className="text-sm font-bold text-emerald-700">{sent}</p>}
        </div>
        <ErrorNote error={error} />
      </Block>

      {(p.note || sentPapers.length > 0) && (
        <Block title="Already sent">
          {p.note && <p className="rounded-xl bg-mist p-3 text-sm">{p.note.text}</p>}
          <ul className="mt-2 space-y-1">
            {sentPapers.map((x) => (
              <li key={x.id} className="text-sm">
                <a href={fileUrl(`/gp/papers/${x.id}/file`)} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">
                  {x.kind}: {x.filename}
                </a>
                <span className="text-muted"> · {x.to_caregiver ? `to ${first} and ${p.caregiver}` : `to ${first} only`}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}
    </div>
  );
}

function Summary({ p }) {
  if (!p.shared)
    return (
      <p className="rounded-xl bg-mist p-3 text-sm">
        She has turned off sharing with her clinic, so there is no Carekaki summary. You can still send a note and papers after the visit.
      </p>
    );
  return (
    <>
      <Block title="Told Carekaki in the last 2 weeks">
        {p.reported.length === 0 ? (
          <p className="text-muted">Nothing reported.</p>
        ) : (
          <ul className="space-y-2">
            {p.reported.map((r, i) => (
              <li key={i} className="rounded-xl bg-mist p-3">
                <div className="flex items-center gap-2">
                  <Chip value={r.kind} />
                  <span className="text-xs text-muted">{shortDate(r.at)}</span>
                </div>
                <p className="mt-1 font-bold">"{r.english}"</p>
                {r.original && r.original !== r.english && <p className="text-sm italic text-muted">{r.original}</p>}
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Medicine doses, last 7 days">
        <p>
          <span className="font-extrabold text-emerald-700">{p.doses_7_days.taken} taken</span>
          {" · "}
          <span className={`font-extrabold ${p.doses_7_days.missed ? "text-rose-700" : "text-muted"}`}>{p.doses_7_days.missed} missed</span>
        </p>
      </Block>

      <Block title="Current medicines">
        <ul className="divide-y divide-line">
          {p.medicines.map((m, i) => (
            <li key={i} className="flex items-center gap-2 py-2">
              <span className="flex-1">
                <span className="font-bold">
                  {m.name} {m.strength}
                </span>
                <span className="block text-sm text-muted">
                  {[m.dose, m.times && `at ${m.times.replaceAll(",", ", ")}`, m.food].filter(Boolean).join(" · ")}
                </span>
              </span>
              {m.change !== "SAME" && <Chip value={m.change} />}
            </li>
          ))}
        </ul>
      </Block>

      {p.past_notes.length > 0 && (
        <Block title="Earlier visit notes">
          <ul className="space-y-2">
            {p.past_notes.map((n, i) => (
              <li key={i} className="text-sm">
                <span className="text-muted">
                  {shortDate(n.at)}, {n.doctor}:
                </span>{" "}
                {n.text}
              </li>
            ))}
          </ul>
        </Block>
      )}
    </>
  );
}

function Block({ title, children }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{title}</h3>
      {children}
    </div>
  );
}
