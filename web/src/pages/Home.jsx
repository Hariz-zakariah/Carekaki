// Home: HealthHub-style. Always your own info: what needs attention,
// the next medicine and the service tiles. "Ask Carekaki" floats on every page.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, fmtDay, fmtTime } from "../api.js";
import { ErrorNote, SectionTitle, useApi } from "../components/ui.jsx";
import { Icon } from "../components/icons.jsx";
import ServiceGrid from "../components/ServiceGrid.jsx";
import DemoPanel from "../components/DemoPanel.jsx";
import { ACCOUNTS, setViewing, useDemo } from "../components/demoState.js";
import { Badge, useBadges } from "../components/badges.jsx";
import { Logo, LogoArc } from "../components/Logo.jsx";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function AttentionRow({ icon, tone, title, sub, children }) {
  const tones = {
    warn: "bg-[#fde7d2] text-[#b4530a]",
    brand: "bg-brand-soft text-brand",
    info: "bg-[#e4ecf6] text-[#1d5c8c]",
    danger: "bg-rose-100 text-rose-700",
  };
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
      <span className={`flex h-11 w-11 flex-none items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon name={icon} size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold leading-snug">{title}</p>
        {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
      </div>
      <div className="flex flex-none flex-col items-end gap-1.5">{children}</div>
    </div>
  );
}

const pill = "flex h-9 items-center rounded-full bg-ink px-3.5 text-[13px] font-bold text-white";

export default function Home() {
  const { data, error, reload } = useApi("/today", { poll: 5000 });
  const [params] = useSearchParams();
  // Stage controls for the live demo (send a reminder now, fake a reply...). Only with ?demo=1 in the address.
  const demo = params.get("demo") === "1";
  const { phone, other, access, link, proxy } = useDemo();
  const { total } = useBadges();
  const bills = useApi("/bills", { poll: 8000 });
  const refills = useApi("/refills");
  const appts = useApi("/appointments/upcoming", { poll: 8000 });

  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;

  // Home is always your own info. Someone you look after is opened from Family & Carers.
  const show = "own";
  const userName = phone === "daniel" ? "Daniel" : "Aminah";
  const them = ACCOUNTS[other];
  const w = them.her ? { they: "she", them: "her" } : { they: "he", them: "him" };
  const dismiss = (id) => api(`/alerts/${id}/read`, { method: "POST" }).then(reload);
  const next = data.reminders.find((r) => r.status === "scheduled" || r.status === "sent");

  return (
    <>
      <header className="bg-night relative -mx-4 -mt-4 space-y-4 overflow-hidden rounded-b-[28px] px-5 pb-7 pt-5 text-white">
        <LogoArc size={340} className="-right-28 -top-16" />
        <div className="relative flex items-center justify-between">
          <Logo size={34} onDark />
          <Link to="/services" aria-label="Notifications" className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
            <Icon name="bell" size={22} />
            <Badge count={total} className="absolute -right-1 -top-1" />
          </Link>
        </div>
        <div className="relative">
          <p className="text-sm font-semibold text-gold">{fmtDay(data.date)}</p>
          <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-tight">
            {greeting()}, {userName}
          </h1>
        </div>
        {/* Next medicine lives in the header: the most important thing gets the grand spot. */}
        {next && (
          <Link
            to="/medicines"
            className="relative flex items-center gap-3 rounded-[20px] border border-white/15 bg-white/[0.08] p-3.5 text-white"
          >
            <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[14px] bg-gold text-ink">
              <Icon name="pill" size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase text-gold">Next medicine · {fmtTime(next.scheduled_at)}</p>
              <p className="text-[17px] font-extrabold">
                {next.medication} {next.strength}
              </p>
              <p className="text-[13px] text-night-text">{[next.dose_text, next.food].filter(Boolean).join(", ")}</p>
            </div>
            <Icon name="chevron" className="text-night-text" />
          </Link>
        )}
      </header>

      {(show === "own" || show === "senior") && (
        <>
          <section className="space-y-2.5">
            <SectionTitle>Needing your attention</SectionTitle>
            {link === "invited" && (
              <AttentionRow icon="family" tone="info" title={`${them.name} invited you to be ${w.them === "her" ? "her" : "his"} caregiver`} sub="Accept or decline in Family & Carers">
                <Link to="/family" className={pill}>
                  Review
                </Link>
              </AttentionRow>
            )}
            {!proxy &&
              access.requests.map((r) => (
                <AttentionRow key={`r${r.id}`} icon="family" tone="info" title={`${r.name} wants to be your caregiver`} sub="To help with your health info">
                  <Link to="/family" className={pill}>
                    Review
                  </Link>
                </AttentionRow>
              ))}
            {(appts.data || [])
              .filter((a) => a.can_register && !a.queue)
              .slice(0, 1)
              .map((a) => (
                <AttentionRow key={`q${a.id}`} icon="calendar" tone="brand" title={`${a.title} soon`} sub={`${fmtDay(a.starts_at)}, ${fmtTime(a.starts_at)} · get your queue number`}>
                  <Link to="/appointments" className={pill}>
                    Register
                  </Link>
                </AttentionRow>
              ))}
            {bills.data?.total_due > 0 && !proxy && (
              <AttentionRow icon="card" tone="warn" title={`$${bills.data.total_due.toFixed(2)} in bills to pay`} sub="From polyclinic and hospital visits">
                <Link to="/payments" className={pill}>
                  Pay
                </Link>
              </AttentionRow>
            )}
            {(refills.data?.medicines || [])
              .filter((m) => m.days_left <= 7)
              .slice(0, 1)
              .map((m) => (
                <AttentionRow key={`m${m.id}`} icon="pill" tone="info" title={`${m.name} runs out in ${m.days_left} days`} sub="Get a refill delivered">
                  <Link to="/refill" className={pill}>
                    Refill
                  </Link>
                </AttentionRow>
              ))}
            {(proxy ? data.alerts.length : access.requests.length + (link === "invited" ? 1 : 0)) === 0 && data.drafts_to_review.length === 0 && (proxy || !bills.data?.total_due) && (
              <p className="text-sm text-muted">All good. Nothing needs you right now.</p>
            )}
            {show === "senior" && data.alerts.map((a) => (
              <AttentionRow
                key={a.id}
                icon={a.emergency ? "alert" : a.kind === "new_document" ? "records" : "alert"}
                tone={a.emergency ? "danger" : a.kind === "new_document" ? "info" : "warn"}
                title={a.text}
              >
                {a.emergency && (
                  <a href="tel:995" className={`${pill} bg-rose-600`}>
                    Call 995
                  </a>
                )}
                {a.link && (
                  <Link to={a.link} className={pill}>
                    Review
                  </Link>
                )}
                <button onClick={() => dismiss(a.id)} className="text-xs font-semibold text-muted underline">
                  Dismiss
                </button>
              </AttentionRow>
            ))}
            {data.drafts_to_review.map((d) => (
              <AttentionRow key={`d${d.id}`} icon="clock" tone="brand" title="New medicine times" sub={`Set by AI from ${d.doc_type}`}>
                <Link to={`/records/${d.id}`} className={pill}>
                  Confirm
                </Link>
              </AttentionRow>
            ))}
          </section>

          {data.next_appointment && (
            <Link
              to="/appointments"
              className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(23,48,45,0.08)]"
            >
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon name="calendar" size={22} />
              </span>
              <div className="flex-1">
                <p className="text-xs font-semibold text-muted">Next appointment</p>
                <p className="font-bold">{data.next_appointment.title}</p>
                <p className="text-[13px] text-muted">
                  {fmtDay(data.next_appointment.starts_at)}, {fmtTime(data.next_appointment.starts_at)}
                </p>
              </div>
            </Link>
          )}
        </>
      )}

      <section className="space-y-3">
        <SectionTitle right={<Link to="/services" className="text-[13px] font-extrabold text-brand">See all</Link>}>Services</SectionTitle>
        <ServiceGrid />
      </section>

      {demo && <DemoPanel onDone={reload} />}
    </>
  );
}
