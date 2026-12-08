import { Link } from "react-router-dom";
import { buildPoints } from "../components/summary.js";
import { Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";

export default function Health() {
  const { data, error } = useApi("/health-summary");
  const today = useApi("/today");
  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-stone-500">Loading…</p>;
  const list = (items) =>
    items.length ? (
      <ul className="list-disc pl-5 text-sm">{items.map((n) => <li key={n.id}>{n.text}</li>)}</ul>
    ) : (
      <p className="text-sm text-stone-500">None recorded.</p>
    );

  const points = buildPoints(data, today.data?.next_appointment);

  return (
    <>
      <PageHeader
        title={`${today.data?.senior.display_name || "Health"} summary`}
        subtitle="From documents issued by clinics and hospitals"
      />

      <section data-ai="summary" className="space-y-2.5 rounded-[20px] bg-brand p-4 text-white">
        <h2 className="text-[17px] font-extrabold">What you need to know</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
          {points.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <div className="flex gap-3 pt-1 text-sm font-bold">
          <Link to="/records" className="underline">Clinic documents</Link>
          <Link to="/medicines" className="underline">Medicine times</Link>
        </div>
      </section>

      <h2 className="pt-2 font-bold">Details</h2>
      <Card title="Allergies" className={data.allergies.length ? "bg-rose-50" : ""}>{list(data.allergies)}</Card>
      <Card title="Current medicines">
        <ul className="divide-y divide-stone-100">
          {data.current_medicines.map((m) => (
            <li key={m.id} className="py-2">
              <p className="font-medium">{m.name} {m.strength}</p>
              <p className="text-xs text-stone-500">
                {[m.dose_text, m.frequency, m.food].filter(Boolean).join(" · ")} · reminders {m.times || "not set"}
              </p>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Conditions">{list(data.conditions)}</Card>
      <Card title="Warnings">{list(data.warnings)}</Card>
      <Card title="Tests to do">{list(data.tests)}</Card>
      {data.stopped_medicines.length > 0 && (
        <Card title="Recently stopped">
          <ul className="text-sm text-stone-500 line-through">
            {data.stopped_medicines.map((m) => <li key={m.id}>{m.name} {m.strength}</li>)}
          </ul>
        </Card>
      )}
    </>
  );
}
