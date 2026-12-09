// GP clinic view: what the neighbourhood GP sees on the clinic computer.
// - The day as one-hour slots with a limit per slot, so the waiting room never overflows.
//   Grey places are patients booked by phone or at the counter (made-up numbers for the demo).
// - Patients who booked through Ask Carekaki, with a short summary of their week at home.
// - A visit note box: the note goes to the caregiver in English and to the senior in her language.
// Opens at /gp without the patient login (a real clinic login comes before any launch).
import { useEffect, useState } from "react";
import { api, fmtTime } from "../api.js";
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

export default function GpClinic() {
  const [day, setDay] = useState(iso(new Date()));
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(null);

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
  }, [day]);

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
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-extrabold">{longDay(day)}</h2>
            {data?.open && (
              <p className="text-sm text-muted">
                {data.carekaki_patients} booked through Carekaki · {data.slots[0]?.capacity} places an hour
              </p>
            )}
          </div>
          <ErrorNote error={error} />
          {data && !data.open && <p className="rounded-2xl bg-white p-4 text-muted">The clinic is closed on this day.</p>}
          {data?.open &&
            data.slots.map((slot) => (
              <Slot key={slot.at} slot={slot} picked={picked} onPick={setPicked} />
            ))}
        </section>

        <section>
          {picked ? (
            <Patient key={picked} id={picked} />
          ) : (
            <div className="rounded-2xl bg-white p-6 text-muted shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
              <p className="text-lg font-bold text-ink">Pick a patient</p>
              <p className="mt-1">
                Patients who book through Carekaki show here with a summary of their week at home: medicines, doses
                missed, and anything they told Carekaki, in English.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function Slot({ slot, picked, onPick }) {
  const places = Array.from({ length: slot.capacity }, (_, i) =>
    i < slot.patients.length ? "carekaki" : i < slot.booked ? "other" : "free"
  );
  return (
    <div className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
      <div className="flex items-center gap-3">
        <p className="w-24 whitespace-nowrap text-lg font-extrabold">{fmtTime(slot.at)}</p>
        <div className="flex gap-1" aria-label={`${slot.booked} of ${slot.capacity} places booked`}>
          {places.map((p, i) => (
            <span
              key={i}
              className={`h-3 w-8 rounded-full ${p === "carekaki" ? "bg-brand" : p === "other" ? "bg-stone-300" : "border border-line bg-mist"}`}
            />
          ))}
        </div>
        <p className={`ml-auto text-sm font-bold ${slot.full ? "text-rose-700" : "text-muted"}`}>
          {slot.full ? "Full" : `${slot.capacity - slot.booked} free`}
        </p>
      </div>
      {slot.patients.length > 0 && (
        <ul className="mt-3 space-y-2">
          {slot.patients.map((p) => (
            <li key={p.appointment_id}>
              <button
                onClick={() => onPick(p.appointment_id)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                  picked === p.appointment_id ? "border-brand bg-brand-soft" : "border-line hover:bg-mist"
                }`}
              >
                <span className="flex-1">
                  <span className="font-bold">{p.name}</span>
                  {p.age ? <span className="text-muted">, {p.age}</span> : null}
                  <span className="block text-sm text-muted">
                    {fmtTime(p.at)} · {p.reason} · booked through Carekaki
                  </span>
                </span>
                {p.seen ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">Seen</span>
                ) : !p.shared ? (
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-600">No summary</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Patient({ id }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState("");

  const load = () =>
    api(`/gp/appointments/${id}`)
      .then(setP)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    setSending(true);
    setError("");
    try {
      await api(`/gp/appointments/${id}/note`, { method: "POST", body: { text: note } });
      setSent(`Sent to her family in English, and to ${p.name.split(" ")[0]} in ${p.language} on Telegram.`);
      setNote("");
      load(); // the day list picks up "Seen" on its next poll
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  if (!p) return <ErrorNote error={error} />;
  return (
    <div className="space-y-4 rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
      <div>
        <p className="text-sm text-muted">
          {fmtTime(p.at)} · {p.reason}
        </p>
        <h2 className="text-2xl font-extrabold">
          {p.name}
          {p.age ? `, ${p.age}` : ""}
        </h2>
        <p className="text-sm text-muted">Speaks {p.language}</p>
      </div>

      {!p.shared ? (
        <p className="rounded-xl bg-mist p-3 text-sm">
          She has turned off sharing with her clinic, so there is no Carekaki summary. You can still write a visit note.
        </p>
      ) : (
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
                      <span className="text-xs text-muted">{new Date(r.at).toLocaleDateString("en-SG", { day: "numeric", month: "short" })}</span>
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
              <span className={`font-extrabold ${p.doses_7_days.missed ? "text-rose-700" : "text-muted"}`}>
                {p.doses_7_days.missed} missed
              </span>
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
                      {new Date(n.at).toLocaleDateString("en-SG", { day: "numeric", month: "short" })}, {n.doctor}:
                    </span>{" "}
                    {n.text}
                  </li>
                ))}
              </ul>
            </Block>
          )}
        </>
      )}

      <Block title="Visit note">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="e.g. Mild flu. Rest 3 days, drink more water. Come back if fever lasts."
          className="w-full rounded-xl border border-line p-3"
        />
        <p className="mt-1 text-xs text-muted">Her family gets this in English. She gets it in {p.language} on Telegram.</p>
        <div className="mt-2 flex items-center gap-3">
          <Button onClick={send} disabled={!note.trim() || sending}>
            {sending ? "Sending..." : "Send to patient and family"}
          </Button>
          {sent && <p className="text-sm font-bold text-emerald-700">{sent}</p>}
        </div>
        <ErrorNote error={error} />
      </Block>
    </div>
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
