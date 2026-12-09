import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, fmtDay, fmtTime } from "../api.js";
import { Button, Card, Chip, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";
import { useAssistant } from "../components/assistant.jsx";

export default function CalendarPage() {
  const { data, error, reload } = useApi("/calendar?days=14");
  const clashes = useApi("/calendar/clashes");
  const [booking, setBooking] = useState(null);
  const [form, setForm] = useState({ title: "", starts_at: "", location: "" });
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const assistant = useAssistant();
  const fromAI = params.get("ai") === "1";

  // The assistant opens this page with ?ai=1&title=…&when=…&where=… and we fill the form.
  useEffect(() => {
    if (!fromAI) return;
    const t = setTimeout(
      () => setForm({ title: params.get("title") || "", starts_at: params.get("when") || "", location: params.get("where") || "" }),
      900
    );
    return () => clearTimeout(t);
  }, [fromAI, params]);

  const book = async (id) => {
    setBooking(await api("/homage/book", { method: "POST", body: { appointment_id: id } }));
    clashes.reload();
    reload();
  };
  const add = async (e) => {
    e.preventDefault();
    await api("/appointments", { method: "POST", body: form });
    setForm({ title: "", starts_at: "", location: "" });
    reload();
    clashes.reload();
    if (fromAI) {
      assistant.finish(`Done! ${form.title} at ${form.location} is booked.`);
      navigate("/calendar", { replace: true });
    }
  };

  const byDay = {};
  (data || []).forEach((item) => {
    const day = fmtDay(item.at);
    (byDay[day] ||= []).push(item);
  });

  return (
    <>
      <PageHeader title="Calendar" back="/appointments" />
      <ErrorNote error={error} />

      {(clashes.data || []).map((c) => (
        <div key={c.appointment.id} className="rounded-2xl bg-amber-50 p-4 shadow-sm">
          <p className="font-medium">
            ⚠️ {c.appointment.title} on {fmtDay(c.appointment.starts_at)} {fmtTime(c.appointment.starts_at)}
          </p>
          <p className="text-sm text-stone-600">{c.reason}</p>
          <Button className="mt-2" onClick={() => book(c.appointment.id)}>Book a Homage escort</Button>
        </div>
      ))}

      {booking && (
        <Card title="Escort booked ✅">
          <p className="text-sm">Ref {booking.booking_ref} · {booking.service}</p>
          <p className="text-sm">Pick-up {fmtDay(booking.pickup)} {fmtTime(booking.pickup)}</p>
          <p className="mt-2 text-xs text-stone-500">{booking.note}</p>
        </Card>
      )}

      {Object.entries(byDay).map(([day, items]) => (
        <Card key={day} title={day}>
          <ul className="space-y-1">
            {items.map((i) => (
              <li key={`${i.type}-${i.id}`} className="flex items-center justify-between text-sm">
                <span>
                  {i.type === "appointment" ? "🩺" : "💊"} {fmtTime(i.at)} {i.title}
                  {i.escort_booked && " · escort booked"}
                </span>
                {i.status && <Chip value={i.status} />}
              </li>
            ))}
          </ul>
        </Card>
      ))}

      <div data-ai="add-appointment">
      <Card title="Add appointment" className="scroll-mt-24">
        <form onSubmit={add} className="space-y-2">
          <input required placeholder="What (e.g. Eye check)" className="w-full rounded-xl border p-2"
            value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input required type="datetime-local" className="w-full rounded-xl border p-2"
            value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
          <input placeholder="Where" className="w-full rounded-xl border p-2"
            value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          <Button type="submit" data-ai="add-button">Add</Button>
        </form>
      </Card>
      </div>
    </>
  );
}
