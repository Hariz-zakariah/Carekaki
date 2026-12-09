// Medicines page: today's reminders, worked out by the AI from the confirmed prescriptions.
import { Link } from "react-router-dom";
import { fmtDay, fmtTime } from "../api.js";
import { Card, Chip, ErrorNote, PageHeader, SectionTitle, useApi } from "../components/ui.jsx";
import { LogoArc } from "../components/Logo.jsx";

// Gold ring showing how many of today's doses are taken.
function ProgressRing({ done, total }) {
  const c = 2 * Math.PI * 40;
  const part = total ? (done / total) * c : 0;
  return (
    <svg width="84" height="84" viewBox="0 0 100 100" role="img" aria-label={`${done} of ${total} doses taken today`} className="relative flex-none">
      <circle cx="50" cy="50" r="40" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="10" />
      <circle cx="50" cy="50" r="40" fill="none" stroke="#f2c06b" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${part} ${c}`} transform="rotate(-90 50 50)" />
      <text x="50" y="57" textAnchor="middle" fontSize="22" fontWeight="800" fill="#ffffff">
        {done}/{total}
      </text>
    </svg>
  );
}

export default function Medicines() {
  const { data, error } = useApi("/today", { poll: 5000 });

  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;

  const taken = data.reminders.filter((r) => r.status === "taken").length;
  const nextId = data.reminders.find((r) => r.status === "scheduled" || r.status === "sent")?.id;

  return (
    <>
      <PageHeader title="Medicines" subtitle={`${data.senior.display_name} · ${fmtDay(data.date)}`} />
      {/* Today at a glance: progress ring (display only) */}
      <div className="bg-night relative flex items-center gap-4 overflow-hidden rounded-3xl p-5 text-white">
        <LogoArc size={220} className="-right-16 -top-14" />
        <ProgressRing done={taken} total={data.reminders.length} />
        <div className="relative">
          <p className="text-[13px] font-bold uppercase text-gold">Today</p>
          <p className="text-xl font-extrabold">
            {taken} of {data.reminders.length} taken
          </p>
          <p className="text-sm text-night-text">Reminder times are set from the doctor's prescription.</p>
        </div>
      </div>

      <SectionTitle>Today's doses</SectionTitle>
      {data.reminders.length === 0 && <p className="text-sm text-muted">No reminders today.</p>}
      <ul className="space-y-2.5">
        {data.reminders.map((r) => (
          <li
            key={r.id}
            data-ai={r.id === nextId ? "next-medicine" : undefined}
            className={`flex items-center gap-3 rounded-[20px] bg-white p-3.5 shadow-[0_1px_3px_rgba(23,48,45,0.10)] ${
              r.id === nextId ? "border-2 border-[#e8a33d]" : r.status === "taken" ? "opacity-75" : ""
            }`}
          >
            <span className="w-16 flex-none text-[15px] font-extrabold text-brand">{fmtTime(r.scheduled_at)}</span>
            <div className="min-w-0 flex-1">
              <p className="font-extrabold">
                {r.medication} {r.strength}
              </p>
              <p className="text-[13px] text-muted">
                {[r.dose_text, r.food].filter(Boolean).join(", ")}
                {r.reply_english && ` · “${r.reply_english}”`}
              </p>
            </div>
            <Chip value={r.status} />
          </li>
        ))}
      </ul>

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
