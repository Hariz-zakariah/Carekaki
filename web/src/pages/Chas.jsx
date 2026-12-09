// CHAS card and Healthier SG, HealthHub-style. MOCK sample data.
// The card follows the CHAS card layout (tier colour, big CHAS letters, holder, NRIC, validity),
// with no logos, a masked NRIC and a faint SAMPLE mark so it can't pass for a real card.
import { useState } from "react";
import { Link } from "react-router-dom";
import { fmtDay } from "../api.js";
import { Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";

// Tier colours, matched to the CHAS card look: light/mid/deep background, and the dark ink used
// for the letter shadow and the "Community Health Assist Scheme" line.
const TIERS = {
  Blue: { code: "B", light: "#8cc0f2", mid: "#3f8fdc", deep: "#1f63b8", ink: "#123a78", meaning: "Lower-income households" },
  Orange: { code: "O", light: "#f8b27a", mid: "#f2793a", deep: "#ec4f23", ink: "#a3213c", meaning: "Lower-middle-income households" },
  Green: { code: "G", light: "#b5e25a", mid: "#6cc63f", deep: "#3f9e35", ink: "#1e5a33", meaning: "All other Singapore Citizens" },
};

// "2027-06-30" -> "30 JUN 2027"
const cardDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();

// Sizes use cqw (percent of the card's width), so the card keeps its proportions at any size,
// like a real 85.6 x 54 mm card. Sample only: masked NRIC, faint SAMPLE mark, no logos.
function ChasCard({ data }) {
  const [back, setBack] = useState(false);
  const tierName = (data.card.match(/Blue|Orange|Green/) || ["Green"])[0];
  const t = TIERS[tierName];
  const base = `linear-gradient(115deg, ${t.light} 0%, ${t.mid} 45%, ${t.deep} 100%)`;

  return (
    <button
      data-ai="chas"
      onClick={() => setBack(!back)}
      aria-label={`${data.card} card for ${data.holder}. Tap to see the ${back ? "front" : "back"}.`}
      className="relative mx-auto block aspect-[85.6/54] w-full max-w-[420px] overflow-hidden rounded-[18px] text-left shadow-[0_10px_24px_rgba(23,48,45,0.25)] [container-type:inline-size]"
      style={{ background: base }}
    >
      {/* faceted light shapes, like the printed card */}
      <span aria-hidden="true" className="absolute inset-0 bg-white/15 [clip-path:polygon(0_0,38%_0,62%_60%,0_100%)]" />
      <span aria-hidden="true" className="absolute inset-0 bg-white/10 [clip-path:polygon(48%_0,100%_0,100%_55%,70%_100%,52%_100%,58%_45%)]" />
      <span aria-hidden="true" className="absolute inset-0 bg-black/[0.06] [clip-path:polygon(60%_100%,100%_62%,100%_100%)]" />
      <span aria-hidden="true" className="absolute inset-0 bg-white/10 [clip-path:polygon(0_55%,45%_75%,30%_100%,0_100%)]" />
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-[78%] -translate-x-1/2 -translate-y-1/2 rotate-[-12deg] font-extrabold tracking-[0.3em] text-white/20"
        style={{ fontSize: "5cqw" }}
      >
        SAMPLE
      </span>

      {!back ? (
        <div className="absolute inset-0 px-[5.5cqw] py-[5cqw]">
          <span className="absolute right-[5cqw] top-[4cqw] font-extrabold" style={{ fontSize: "4.2cqw", color: "#222" }}>
            {t.code}
          </span>

          <div className="mt-[6cqw] text-center">
            <p
              className="font-black leading-none text-white"
              style={{ fontSize: "21cqw", letterSpacing: "1.8cqw", textShadow: `0.9cqw 0.9cqw 0 ${t.ink}`, marginLeft: "1.8cqw" }}
            >
              CHAS
            </p>
            <p className="mt-[1.5cqw] font-extrabold" style={{ fontSize: "4.3cqw", color: t.ink }}>
              Community Health Assist Scheme
            </p>
          </div>

          <div className="absolute inset-x-[5.5cqw] bottom-[5cqw] flex items-end justify-between gap-[3cqw]" style={{ fontSize: "3.3cqw", color: "#222" }}>
            <div className="max-w-[48%] font-bold leading-snug">
              <p>{data.holder.toUpperCase()}</p>
              <p className="tracking-wide">{data.nric}</p>
            </div>
            <div className="grid flex-none grid-cols-[auto_auto] gap-x-[2.5cqw] font-bold leading-snug">
              <span>Valid from</span>
              <span>{cardDate(data.issued)}</span>
              <span>Valid till</span>
              <span>{cardDate(data.valid_until)}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col justify-between px-[6cqw] py-[5.5cqw]" style={{ color: "#222", fontSize: "3.6cqw" }}>
          <div>
            <p className="font-extrabold" style={{ fontSize: "5cqw", color: t.ink }}>
              {data.card}
            </p>
            <p className="font-semibold">{t.meaning}</p>
            {data.pioneer_or_merdeka && data.pioneer_or_merdeka !== "Not applicable" && (
              <p className="font-semibold">Also covered: {data.pioneer_or_merdeka}</p>
            )}
          </div>
          <ul className="space-y-[1cqw] font-medium">
            <li>• Show this card at CHAS GP and dental clinics</li>
            <li>• Subsidies apply to common and chronic conditions</li>
          </ul>
          <p className="font-semibold opacity-80">Sample card for the demo. Not valid for subsidies.</p>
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
