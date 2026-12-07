import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Button, Card, ErrorNote } from "../components/ui.jsx";

const FIELDS = [
  ["age", "Age", "number"],
  ["adl_help_count", "Daily activities she needs help with (0-6)", "number"],
  ["household_income_per_person", "Household income per person (S$/month)", "number"],
];

export default function Schemes() {
  const [profile, setProfile] = useState(null);
  const [results, setResults] = useState([]);
  const [explained, setExplained] = useState({});
  const [error, setError] = useState("");

  const check = (body = {}) =>
    api("/schemes/check", { method: "POST", body })
      .then((d) => {
        setProfile(d.profile);
        setResults(d.results);
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    check();
  }, []);

  const explain = async (id) => {
    const d = await api(`/schemes/explain/${id}`);
    setExplained({ ...explained, [id]: d.next_steps });
  };

  return (
    <>
      <h1 className="text-2xl font-bold">Support you may qualify for</h1>
      <p className="text-sm text-stone-500">
        Based on fixed rules, not AI. Only the agency can decide. Amounts must be verified with AIC.
      </p>
      <ErrorNote error={error} />
      {profile && (
        <Card title="Profile">
          <div className="space-y-2">
            {FIELDS.map(([key, label, type]) => (
              <label key={key} className="block text-sm">
                {label}
                <input type={type} className="mt-1 w-full rounded-xl border p-2" value={profile[key] ?? ""}
                  onChange={(e) => setProfile({ ...profile, [key]: Number(e.target.value) })} />
              </label>
            ))}
            <Button onClick={() => check(profile)}>Check again</Button>
          </div>
        </Card>
      )}
      {results.map((r) => (
        <Card key={r.id} title={r.name} className={r.may_qualify ? "border-l-4 border-emerald-500" : "opacity-60"}>
          <p className="text-sm font-semibold">{r.may_qualify ? "✅ May qualify" : "Probably not eligible"}</p>
          <p className="text-sm">{r.amount_text}</p>
          <ul className="mt-1 list-disc pl-5 text-xs text-stone-600">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
          {r.missing_info.length > 0 && <p className="text-xs text-amber-700">Need: {r.missing_info.join(", ")}</p>}
          {r.may_qualify && (
            <div className="mt-2">
              {explained[r.id] ? (
                <p className="whitespace-pre-line rounded-xl bg-stone-50 p-3 text-sm">{explained[r.id]}</p>
              ) : (
                <Button variant="secondary" onClick={() => explain(r.id)}>What do I do next?</Button>
              )}
              <a href={r.link} target="_blank" rel="noreferrer" className="mt-2 block text-xs text-teal-700 underline">
                Official page
              </a>
            </div>
          )}
        </Card>
      ))}
    </>
  );
}
