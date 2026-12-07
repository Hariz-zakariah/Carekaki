// Medicines page: today's reminders, worked out by the AI from the confirmed prescriptions.
import { Link } from "react-router-dom";
import { fmtDay, fmtTime } from "../api.js";
import { Card, Chip, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";

export default function Medicines() {
  const { data, error } = useApi("/today", { poll: 5000 });

  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;

  const taken = data.reminders.filter((r) => r.status === "taken").length;
  const nextId = data.reminders.find((r) => r.status === "scheduled" || r.status === "sent")?.id;

  return (
    <>
      <PageHeader title="Medicines" subtitle={`${data.senior.display_name} · ${fmtDay(data.date)}`} />
      <p className="text-muted">
        {taken} of {data.reminders.length} medicines taken today. Reminder times are set from the doctor's
        prescription.
      </p>

      <Card title="Today">
        {data.reminders.length === 0 && <p className="text-sm text-muted">No reminders today.</p>}
        <ul className="divide-y divide-mist">
          {data.reminders.map((r) => (
            <li
              key={r.id}
              data-ai={r.id === nextId ? "next-medicine" : undefined}
              className={`flex items-center justify-between gap-3 py-3 ${r.id === nextId ? "-mx-2 rounded-xl bg-brand-soft px-2" : ""}`}
            >
              <div>
                <p className="font-bold">
                  {fmtTime(r.scheduled_at)} · {r.medication} {r.strength}
                </p>
                <p className="text-xs text-muted">
                  {[r.dose_text, r.food].filter(Boolean).join(", ")}
                  {r.reply_english && ` · “${r.reply_english}”`}
                </p>
              </div>
              <Chip value={r.status} />
            </li>
          ))}
        </ul>
      </Card>

      {data.drafts_to_review.length > 0 && (
        <Card title="New prescription to confirm">
          <p className="mb-2 text-sm text-muted">The AI has worked out new reminder times. Check them before they start.</p>
          {data.drafts_to_review.map((d) => (
            <Link key={d.id} to={`/records/${d.id}`} className="block py-1 font-bold text-brand underline">
              {d.doc_type}
            </Link>
          ))}
        </Card>
      )}
    </>
  );
}
