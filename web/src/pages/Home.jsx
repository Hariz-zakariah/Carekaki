// Home: HealthHub-style. Whose profile you are viewing, what needs attention,
// the next medicine and the service tiles. "Ask Carekaki" floats on every page.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, fmtDay, fmtTime } from "../api.js";
import { ErrorNote, useApi } from "../components/ui.jsx";
import { Icon } from "../components/icons.jsx";
import ServiceGrid from "../components/ServiceGrid.jsx";
import DemoPanel from "../components/DemoPanel.jsx";
import { ACCOUNTS, setViewing, useDemo } from "../components/demoState.js";
import StatusLight from "../components/StatusLight.jsx";
import { Badge, useBadges } from "../components/badges.jsx";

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
  const [menu, setMenu] = useState(false);
  const { phone, other, access, link, allowed, nickname, viewing, proxy } = useDemo();
  const { total } = useBadges();
  const bills = useApi("/bills", { poll: 8000 });
  const refills = useApi("/refills");
  const appts = useApi("/appointments/upcoming", { poll: 8000 });

  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;

  // Either account can look after the other. You see your own data ("Me"),
  // or theirs once they've allowed you and you switched to them.
  const show = viewing !== "senior" ? "own" : allowed ? "senior" : "locked";
  const userName = phone === "daniel" ? "Daniel" : "Aminah";
  const them = ACCOUNTS[other];
  const w = them.her ? { they: "she", them: "her" } : { they: "he", them: "him" };
  const linkText = { pending: `Request sent, waiting for ${w.them}`, invited: `${w.they[0].toUpperCase()}${w.they.slice(1)} invited you. Tap to accept`, rejected: `${w.they[0].toUpperCase()}${w.they.slice(1)} declined your request` };
  const pick = (v) => {
    setViewing(v);
    setMenu(false);
  };
  const dismiss = (id) => api(`/alerts/${id}/read`, { method: "POST" }).then(reload);
  const next = data.reminders.find((r) => r.status === "scheduled" || r.status === "sent");
  const viewingName = show === "own" ? "Me" : nickname;

  return (
    <>
      <header className="-mx-4 -mt-4 space-y-3 bg-brand px-5 pb-5 pt-5 text-white">
        <div className="flex items-center justify-between">
          <span className="text-xl font-extrabold">Carekaki</span>
          <Link to="/services" aria-label="Notifications" className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
            <Icon name="bell" size={22} />
            <Badge count={total} className="absolute -right-1 -top-1" />
          </Link>
        </div>
        <div>
          <p className="text-sm opacity-90">{fmtDay(data.date)}</p>
          <h1 className="text-2xl font-extrabold">
            {greeting()}, {userName}
          </h1>
        </div>
        <div className="relative">
          <button
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            className="flex h-10 items-center gap-2 rounded-full bg-white/15 pl-1.5 pr-3.5 text-sm font-semibold"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-xs font-extrabold text-brand">
              {viewingName[0]}
            </span>
            Viewing: {viewingName} ▾
          </button>
          {menu && (
            <div className="absolute left-0 top-12 z-20 w-64 rounded-2xl bg-white text-ink shadow-lg [&>*:first-child]:rounded-t-2xl [&>*:last-child]:rounded-b-2xl">
              <button onClick={() => pick("me")} className="block w-full px-4 py-3 text-left text-sm font-semibold hover:bg-mist">
                Me ({userName})
              </button>
              {/* Like a friend request: they only become viewable once they accept. */}
              {link === "allowed" ? (
                <button onClick={() => pick("senior")} className="flex w-full items-center justify-between gap-3 border-t border-mist px-4 py-3 text-left text-sm font-semibold hover:bg-mist">
                  {nickname} ({them.name})
                  <StatusLight status="allowed" />
                </button>
              ) : link !== "none" ? (
                <Link to="/family" className="flex w-full items-center justify-between gap-3 border-t border-mist px-4 py-3 text-left text-sm text-muted">
                  <span>
                    {nickname} ({them.name})
                    <span className="block text-xs">{linkText[link]}</span>
                  </span>
                  <StatusLight status={link} />
                </Link>
              ) : null}
              <Link to="/family" className="block border-t border-mist px-4 py-3 text-sm font-bold text-brand">
                + Add someone you care for
              </Link>
            </div>
          )}
        </div>
      </header>

      {show === "locked" && (
        <div className="space-y-3 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
          <p className="flex items-center gap-2 font-bold">
            <StatusLight status={link} />
            {nickname} hasn't given you access
          </p>
          <Link to="/family" className="inline-flex h-11 items-center rounded-full bg-brand px-5 font-bold text-white">
            Open Family & Carers
          </Link>
        </div>
      )}
      {(show === "own" || show === "senior") && (
        <>
          <section className="space-y-2.5">
            <h2 className="font-bold">Needing your attention</h2>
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

          {next && (
            <Link
              to="/medicines"
              className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(23,48,45,0.08)]"
            >
              <div className="flex-1">
                <p className="text-xs font-bold uppercase text-brand">Next medicine · {fmtTime(next.scheduled_at)}</p>
                <p className="text-[17px] font-extrabold">
                  {next.medication} {next.strength}
                </p>
                <p className="text-[13px] text-muted">{[next.dose_text, next.food].filter(Boolean).join(", ")}</p>
              </div>
              <Icon name="chevron" className="text-[#8a9a97]" />
            </Link>
          )}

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
        <h2 className="font-bold">Services</h2>
        <ServiceGrid />
      </section>

      {demo && <DemoPanel onDone={reload} />}
    </>
  );
}
