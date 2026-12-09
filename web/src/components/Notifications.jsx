// The bell on Home: tap it to see a list of everything waiting on you,
// then tap an item to go straight to it. Uses the same data as the number badges.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApi } from "./ui.jsx";
import { Icon } from "./icons.jsx";
import { Badge } from "./badges.jsx";
import { ACCOUNTS, useDemo } from "./demoState.js";
import { useLang } from "./i18n.js";

function money(n) {
  return `$${Number(n || 0).toFixed(2)}`;
}

export function useNotifications() {
  const { access, link, other, proxy } = useDemo();
  const { t } = useLang();
  const today = useApi("/today", { poll: 10000 });
  const bills = useApi("/bills", { poll: 10000 });
  const refills = useApi("/refills", { poll: 30000 });
  const appts = useApi("/appointments/upcoming", { poll: 10000 });

  const items = [];
  (today.data?.drafts_to_review || []).forEach((d) =>
    items.push({ id: `d${d.id}`, icon: "clock", tone: "brand", title: t("nMedTimes"), sub: t("nMedTimesSub", { doc: d.doc_type }), to: `/records/${d.id}` })
  );
  if (!proxy) {
    access.requests.forEach((r) =>
      items.push({ id: `r${r.id}`, icon: "family", tone: "info", title: t("nRequest", { name: r.name }), sub: r.relation, to: "/family" })
    );
    if (link === "invited") items.push({ id: "inv", icon: "family", tone: "info", title: t("nInvite", { name: ACCOUNTS[other].name }), to: "/family" });
    (bills.data?.bills || [])
      .filter((b) => b.status === "due")
      .forEach((b) => items.push({ id: `b${b.id}`, icon: "card", tone: "warn", title: t("nBill", { what: b.description }), sub: money(b.amount), to: "/payments" }));
  }
  (refills.data?.medicines || [])
    .filter((m) => m.days_left <= 7 && !m.requested) // already on the way: no alert
    .forEach((m) =>
      items.push({ id: `m${m.id}`, icon: "pill", tone: "info", title: t("nRefill", { name: m.name, n: m.days_left }), sub: t("nRefillSub"), to: "/refill" })
    );
  (appts.data || [])
    .filter((a) => a.can_register && !a.queue)
    .forEach((a) => items.push({ id: `a${a.id}`, icon: "calendar", tone: "brand", title: t("nQueue", { title: a.title }), to: "/appointments" }));
  return items;
}

const TONES = {
  warn: "bg-[#fde7d2] text-[#b4530a]",
  brand: "bg-brand-soft text-brand",
  info: "bg-[#e4ecf6] text-[#1d5c8c]",
};

export default function NotificationsButton() {
  const [open, setOpen] = useState(false);
  const items = useNotifications();
  const navigate = useNavigate();
  const { t } = useLang();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={`${t("notifications")} (${items.length})`}
        aria-expanded={open}
        className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/15"
      >
        <Icon name="bell" size={22} />
        <Badge count={items.length} className="absolute -right-1 -top-1" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 mx-auto max-w-xl bg-[rgba(8,20,19,0.55)]" onClick={() => setOpen(false)}>
          <section
            role="dialog"
            aria-label={t("notifications")}
            className="max-h-[80vh] overflow-y-auto rounded-b-[28px] bg-white p-4 pb-5 text-ink shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center gap-2">
              <h2 className="flex-1 text-xl font-extrabold">{t("notifications")}</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-mist">
                <Icon name="close" size={22} />
              </button>
            </div>
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Icon name="check" size={28} strokeWidth={2.6} />
                </span>
                <p className="font-bold">{t("noNotifications")}</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      onClick={() => {
                        setOpen(false);
                        navigate(n.to);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left"
                    >
                      <span className={`flex h-11 w-11 flex-none items-center justify-center rounded-xl ${TONES[n.tone]}`}>
                        <Icon name={n.icon} size={22} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-bold leading-snug">{n.title}</span>
                        {n.sub && <span className="block text-[13px] text-muted">{n.sub}</span>}
                      </span>
                      <Icon name="chevron" className="text-[#8a9a97]" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
