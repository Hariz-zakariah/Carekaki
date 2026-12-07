import { Card, ErrorNote, useApi } from "../components/ui.jsx";

export default function Health() {
  const { data, error } = useApi("/health-summary");
  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-stone-500">Loading…</p>;
  const list = (items) =>
    items.length ? (
      <ul className="list-disc pl-5 text-sm">{items.map((n) => <li key={n.id}>{n.text}</li>)}</ul>
    ) : (
      <p className="text-sm text-stone-500">None recorded.</p>
    );

  return (
    <>
      <h1 className="text-2xl font-bold">Health summary</h1>
      <Card title="⚠️ Allergies" className="border-l-4 border-rose-500">{list(data.allergies)}</Card>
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
