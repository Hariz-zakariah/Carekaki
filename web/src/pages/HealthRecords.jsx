// Health records hub, HealthHub-style: lab results with trends, immunisations, screenings,
// radiology, discharge summaries, MCs and drug allergies. Plus the documents uploaded to Carekaki.
// Data comes from the MOCK hospital feed (sample data).
import { Link, useSearchParams } from "react-router-dom";
import { fmtDay } from "../api.js";
import { Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";
import Records from "./Records.jsx";

const TABS = [
  ["labs", "Lab results"],
  ["documents", "Clinic documents"],
  ["immunisations", "Vaccinations"],
  ["screenings", "Screenings"],
  ["radiology", "X-rays & scans"],
  ["discharge", "Discharge"],
  ["mc", "MCs"],
  ["allergies", "Allergies"],
];

const isGood = (lab, v) => (lab.good_below != null ? v < lab.good_below : v > lab.good_above);

// Small line chart: one dot per result, green when within target.
function Trend({ lab }) {
  const w = 300;
  const h = 90;
  const vals = lab.results.map((r) => r.value);
  const target = lab.good_below ?? lab.good_above;
  const lo = Math.min(...vals, target) * 0.95;
  const hi = Math.max(...vals, target) * 1.05;
  const x = (i) => 16 + (i * (w - 32)) / (vals.length - 1);
  const y = (v) => h - 12 - ((v - lo) / (hi - lo)) * (h - 24);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-24 w-full" role="img" aria-label={`${lab.test} trend: ${vals.join(", ")} ${lab.unit}`}>
      <line x1="8" x2={w - 8} y1={y(target)} y2={y(target)} stroke="#9aa8a5" strokeDasharray="4 4" />
      <text x={w - 8} y={y(target) - 4} textAnchor="end" fontSize="10" fill="#4f625f">target</text>
      <polyline fill="none" stroke="#2f6f68" strokeWidth="2.5" points={vals.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
      {vals.map((v, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(v)} r="5" fill={isGood(lab, v) ? "#1c6b43" : "#b4530a"} />
          <text x={x(i)} y={y(v) - 9} textAnchor="middle" fontSize="11" fontWeight="700" fill="#17302d">{v}</text>
        </g>
      ))}
    </svg>
  );
}

const Empty = ({ list }) => (list.length ? null : <p className="py-3 text-sm text-muted">Nothing recorded.</p>);

function Row({ title, sub, right }) {
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div>
        <p className="font-bold">{title}</p>
        <p className="text-sm text-muted">{sub}</p>
      </div>
      {right && <span className="flex-none text-xs text-muted">{right}</span>}
    </li>
  );
}

export default function HealthRecords() {
  const { data, error } = useApi("/health-records");
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "labs";

  return (
    <>
      <PageHeader title="Health records" subtitle="From polyclinics and hospitals · sample data" back="/services" />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setParams({ tab: key })}
            className={`min-h-10 flex-none rounded-full px-4 text-sm font-bold ${tab === key ? "bg-ink text-white" : "border border-line bg-white"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <ErrorNote error={error} />
      {!data && !error && <p className="text-muted">Loading…</p>}

      {data && tab === "labs" &&
        data.labs.map((lab, i) => {
          const latest = lab.results[lab.results.length - 1];
          const first = lab.results[0];
          return (
            <div key={lab.test} data-ai={i === 0 ? "labs" : `lab-${lab.test.split(" ")[0].toLowerCase()}`}>
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">{lab.test}</p>
                    <p className="text-xs text-muted">Target {lab.target} {lab.unit}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-xl font-extrabold ${isGood(lab, latest.value) ? "text-[#1c6b43]" : "text-[#b4530a]"}`}>
                      {latest.value} <span className="text-xs font-semibold">{lab.unit}</span>
                    </p>
                    <p className="text-xs text-muted">{fmtDay(latest.date)}</p>
                  </div>
                </div>
                <Trend lab={lab} />
                <p className="text-xs text-muted">
                  {latest.value === first.value ? "No change" : latest.value < first.value ? "Down" : "Up"} from {first.value} a year ago.
                  {isGood(lab, latest.value) ? " Within target." : " Not yet within target."}
                </p>
              </Card>
            </div>
          );
        })}

      {data && tab === "immunisations" && (
        <Card>
          <Empty list={data.immunisations} />
          <ul className="divide-y divide-mist">
            {data.immunisations.map((v) => (
              <Row key={v.vaccine} title={v.vaccine} sub={`${fmtDay(v.date)} · ${v.where}`} right={v.next_due ? `Next: ${fmtDay(v.next_due)}` : ""} />
            ))}
          </ul>
        </Card>
      )}
      {data && tab === "screenings" && (
        <Card>
          <Empty list={data.screenings} />
          <ul className="divide-y divide-mist">
            {data.screenings.map((s) => <Row key={s.name} title={s.name} sub={`${s.result} · ${s.where}`} right={fmtDay(s.date)} />)}
          </ul>
        </Card>
      )}
      {data && tab === "radiology" && (
        <Card>
          <Empty list={data.radiology} />
          <ul className="divide-y divide-mist">
            {data.radiology.map((s) => <Row key={s.name} title={s.name} sub={`${s.result} · ${s.where}`} right={fmtDay(s.date)} />)}
          </ul>
        </Card>
      )}
      {data && tab === "discharge" && data.discharge.length === 0 && <Card><Empty list={[]} /></Card>}
      {data && tab === "discharge" &&
        data.discharge.map((d) => (
          <Card key={d.admitted} title={d.where}>
            <p className="text-sm text-muted">{fmtDay(d.admitted)} to {fmtDay(d.discharged)}</p>
            <p className="mt-2 font-semibold">{d.reason}</p>
            <p className="mt-1 text-sm">{d.summary}</p>
          </Card>
        ))}
      {data && tab === "mc" && (
        <Card>
          <Empty list={data.medical_certificates} />
          <ul className="divide-y divide-mist">
            {data.medical_certificates.map((m) => (
              <Row key={m.ref} title={`${fmtDay(m.from)} to ${fmtDay(m.to)}`} sub={`${m.issued_by} · ${m.ref}`} />
            ))}
          </ul>
        </Card>
      )}
      {data && tab === "allergies" && (
        <Card className="bg-rose-50">
          <Empty list={data.drug_allergies} />
          <ul className="divide-y divide-rose-100">
            {data.drug_allergies.map((a) => <Row key={a.drug} title={a.drug} sub={`Reaction: ${a.reaction} · ${a.where}`} right={fmtDay(a.recorded)} />)}
          </ul>
        </Card>
      )}

      {tab === "documents" && <Records embedded />}

      <Link to="/health" className="flex min-h-12 items-center justify-center rounded-2xl bg-white text-sm font-bold text-brand shadow-sm">
        Read the AI health summary
      </Link>
    </>
  );
}
