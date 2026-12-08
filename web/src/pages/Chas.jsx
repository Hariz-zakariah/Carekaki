// CHAS card and Healthier SG, HealthHub-style. MOCK sample data.
import { Link } from "react-router-dom";
import { fmtDay } from "../api.js";
import { Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";

export default function Chas() {
  const { data, error } = useApi("/chas");
  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;
  return (
    <>
      <PageHeader title="CHAS and Healthier SG" subtitle="Sample data for the demo" />
      <div data-ai="chas" className="rounded-[20px] bg-[#c2570c] p-5 text-white">
        <p className="text-sm font-semibold opacity-90">Community Health Assist Scheme</p>
        <p className="mt-1 text-2xl font-extrabold">{data.card}</p>
        <p className="mt-3 text-sm">Valid until {fmtDay(data.valid_until)}</p>
        <p className="text-sm">{data.pioneer_or_merdeka}</p>
      </div>
      <p className="text-xs text-muted">{data.note}</p>

      <Card title="Healthier SG">
        {data.healthier_sg.enrolled ? (
          <>
            <p className="font-semibold">Enrolled with {data.healthier_sg.clinic}</p>
            <p className="text-sm text-muted">Health plan: {data.healthier_sg.health_plan}</p>
          </>
        ) : (
          <p className="text-sm">Not enrolled yet.</p>
        )}
      </Card>
      <Link to="/schemes" className="flex min-h-12 items-center justify-center rounded-2xl bg-white font-bold text-brand shadow-sm">
        Check other support schemes
      </Link>
    </>
  );
}
