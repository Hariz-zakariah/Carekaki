// CHAS card and Healthier SG, HealthHub-style. MOCK sample data.
// The card is drawn in the spirit of a CHAS card (tier colour, holder, NRIC, validity), with no
// government logos, and is clearly marked SAMPLE so it can't pass for a real card.
import { useState } from "react";
import { Link } from "react-router-dom";
import { fmtDay } from "../api.js";
import { Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";

// Tier → card colours (deep → light, for the gradient) and what the tier means.
const TIERS = {
  Blue: { from: "#163f7a", to: "#2f6fc4", text: "Lower-income households", accent: "#9cc4ff" },
  Orange: { from: "#a9420a", to: "#ec8a2c", text: "Lower-middle-income households", accent: "#ffd1a1" },
  Green: { from: "#1c5e3a", to: "#3c9a62", text: "All other Singapore Citizens", accent: "#b8ebc9" },
};

function ChasCard({ data }) {
  const [back, setBack] = useState(false);
  const tierName = (data.card.match(/Blue|Orange|Green/) || ["Green"])[0];
  const tier = TIERS[tierName];
  const pioneer = data.pioneer_or_merdeka && data.pioneer_or_merdeka !== "Not applicable";

  return (
    <button
      data-ai="chas"
      onClick={() => setBack(!back)}
      aria-label={`${data.card} card, tap to see the ${back ? "front" : "back"}`}
      className="relative block aspect-[1.586] w-full overflow-hidden rounded-[18px] p-5 text-left text-white shadow-[0_10px_24px_rgba(23,48,45,0.25)]"
      style={{ background: `linear-gradient(135deg, ${tier.from} 0%, ${tier.to} 100%)` }}
    >
      {/* soft circles for depth */}
      <span aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
      <span aria-hidden="true" className="absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-black/10" />
      {/* SAMPLE watermark */}
      <span aria-hidden="true" className="absolute right-4 top-1/2 -translate-y-1/2 rotate-[-18deg] text-5xl font-extrabold tracking-widest text-white/10">
        SAMPLE
      </span>

      {!back ? (
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-3xl font-extrabold leading-none tracking-wide">CHAS</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider opacity-90">Community Health Assist Scheme</p>
            </div>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wider" style={{ color: tier.from }}>
              {tierName}
            </span>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-wider opacity-80">Cardholder</p>
            <p className="text-lg font-extrabold leading-tight">{data.holder}</p>
            <p className="mt-0.5 font-mono text-sm tracking-widest opacity-95">{data.nric}</p>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider opacity-80">Valid till</p>
              <p className="text-sm font-bold">{fmtDay(data.valid_until)}</p>
            </div>
            {pioneer && (
              <span className="rounded-full border px-2.5 py-1 text-[11px] font-bold" style={{ borderColor: tier.accent, color: tier.accent }}>
                {data.pioneer_or_merdeka}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="relative flex h-full flex-col justify-between text-sm">
          <div>
            <p className="font-extrabold">{data.card}</p>
            <p className="opacity-90">{tier.text}</p>
          </div>
          <ul className="space-y-1 text-[13px] opacity-95">
            <li>• Show this card at CHAS GP and dental clinics</li>
            <li>• Subsidies apply to common and chronic conditions</li>
            <li>• Issued {fmtDay(data.issued)}</li>
          </ul>
          <p className="text-[11px] opacity-80">Sample card for the demo, not valid for subsidies.</p>
        </div>
      )}
    </button>
  );
}

export default function Chas() {
  const { data, error } = useApi("/chas");
  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;
  return (
    <>
      <PageHeader title="CHAS and Healthier SG" subtitle="Sample data for the demo" />
      <ChasCard data={data} />
      <p className="text-center text-xs text-muted">Tap the card to flip it.</p>
      <p className="text-xs text-muted">{data.note}</p>

      <Card title="Healthier SG">
        {data.healthier_sg.enrolled ? (
          <>
            <p className="font-semibold">Enrolled with {data.healthier_sg.clinic}</p>
            <p className="text-sm text-muted">Health plan: {data.healthier_sg.health_plan}</p>
          </>
        ) : (
          <p className="text-sm">Not enrolled yet. {data.healthier_sg.health_plan}</p>
        )}
      </Card>
      <Link to="/schemes" className="flex min-h-12 items-center justify-center rounded-2xl bg-white font-bold text-brand shadow-sm">
        Check other support schemes
      </Link>
    </>
  );
}
