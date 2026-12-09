// The page for someone you look after (opened from Family & Carers once they accept).
// Only the services they share with a caregiver are here. Payments, CHAS card,
// contact details and who-can-see-what never appear.
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ErrorNote, PageHeader, useApi } from "../components/ui.jsx";
import { Icon } from "../components/icons.jsx";
import ServiceGrid from "../components/ServiceGrid.jsx";
import StatusLight from "../components/StatusLight.jsx";
import { ACCOUNTS, NOT_ALLOWED, setViewing, useDemo } from "../components/demoState.js";
import { CARE_SERVICES } from "../components/services.js";
import { fmtDay, fmtTime } from "../api.js";

const card = "rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(23,48,45,0.10)]";

export default function CareFor() {
  const { allowed, proxy, other, nickname } = useDemo();

  // Arriving here starts looking after them (only if they've accepted you).
  useEffect(() => {
    if (allowed && !proxy) setViewing("senior");
  }, [allowed, proxy]);

  if (!allowed) {
    return (
      <>
        <PageHeader title="Not shared with you" back="/family" />
        <p className="text-muted">You can only see someone's info after they accept you as their caregiver.</p>
        <Link to="/family" className="font-semibold text-brand underline">
          Go to Family &amp; Carers
        </Link>
      </>
    );
  }
  if (!proxy) return null; // switching over, the page reloads with their info
  return <Caring name={ACCOUNTS[other].name} nickname={nickname} her={ACCOUNTS[other].her} />;
}

function Caring({ name, nickname, her }) {
  const today = useApi("/today", { poll: 10000 });
  const appts = useApi("/appointments/upcoming", { poll: 5000 }); // her new bookings show up by themselves
  const their = her ? "her" : "his";
  const next = (appts.data || [])[0];
  const alerts = today.data?.alerts || [];
  const meds = (today.data?.reminders || []).filter((r) => r.status === "scheduled" || r.status === "sent");

  return (
    <>
      <PageHeader title={nickname} back="/family" />

      <div className={`${card} flex items-center gap-3`}>
        <span className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-brand-soft text-xl font-extrabold text-brand">{nickname[0]}</span>
        <div className="flex-1">
          <p className="flex items-center gap-2 text-[19px] font-extrabold">
            {name} <StatusLight status="allowed" />
          </p>
          <p className="text-sm text-muted">You're {their} caregiver</p>
        </div>
      </div>

      {today.error && <ErrorNote error={today.error} />}

      {alerts.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold">Alerts</h2>
          {alerts.map((a) => (
            <div key={a.id} className={`${card} flex items-center gap-3 ${a.emergency ? "border-2 border-rose-300" : ""}`}>
              <Icon name="alert" className={a.emergency ? "text-rose-600" : "text-amber-600"} />
              <p className="flex-1 text-sm font-semibold">{a.text}</p>
              {a.emergency && (
                <a href="tel:995" className="h-9 rounded-full bg-rose-600 px-3.5 text-[13px] font-bold leading-9 text-white">
                  Call 995
                </a>
              )}
            </div>
          ))}
        </section>
      )}

      <section className="grid grid-cols-2 gap-2.5">
        <Link to="/appointments" className={card}>
          <p className="text-xs font-semibold text-muted">Next visit</p>
          {next ? (
            <>
              <p className="mt-1 font-bold leading-snug">{next.title}</p>
              <p className="text-sm text-muted">
                {fmtDay(next.starts_at)}, {fmtTime(next.starts_at)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted">None booked</p>
          )}
        </Link>
        <Link to="/medicines" className={card}>
          <p className="text-xs font-semibold text-muted">Medicines today</p>
          <p className="mt-1 text-2xl font-extrabold">{today.data ? meds.length : "…"}</p>
          <p className="text-sm text-muted">still to take</p>
        </Link>
      </section>

      <section className="space-y-3">
        <h2 className="font-bold">What you can do for {their === "her" ? "her" : "him"}</h2>
        <ServiceGrid items={CARE_SERVICES} />
      </section>

      <div className="rounded-2xl bg-mist p-4 text-sm text-muted">
        <p className="mb-1.5 flex items-center gap-1.5 font-bold text-ink">
          <Icon name="shield" size={16} /> Kept private to {nickname}
        </p>
        {NOT_ALLOWED.map((n) => n.replace(/your/g, their)).join(" · ")}
      </div>
    </>
  );
}
