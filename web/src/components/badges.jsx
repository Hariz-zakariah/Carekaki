// Red number badges for things waiting on the person: medicine times to confirm, bills due,
// medicines running low, queue registration open, family access requests.
import { useApi } from "./ui.jsx";
import { useDemo } from "./demoState.js";

export function useBadges() {
  const { access, link, proxy, viewing } = useDemo();
  // Daniel picked "Viewing: Grandma" but she hasn't allowed it: nothing of hers (or his) to show.
  const locked = viewing === "senior" && !proxy;
  const today = useApi("/today", { poll: 10000 });
  const bills = useApi("/bills", { poll: 10000 });
  const refills = useApi("/refills", { poll: 30000 });
  const appts = useApi("/appointments/upcoming", { poll: 10000 });

  const counts = {
    "/medicines": today.data?.drafts_to_review?.length || 0,
    "/payments": proxy ? 0 : (bills.data?.bills || []).filter((b) => b.status === "due").length,
    "/refill": (refills.data?.medicines || []).filter((m) => m.days_left <= 7).length,
    "/appointments": (appts.data || []).filter((a) => a.can_register && !a.queue).length,
    // Requests to be my caregiver, plus an invite for me to be someone's caregiver.
    "/family": access.requests.length + (link === "invited" ? 1 : 0),
  };
  if (locked) Object.keys(counts).forEach((k) => (counts[k] = 0));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { counts, total };
}

export function Badge({ count, className = "" }) {
  if (!count) return null;
  return (
    <span
      aria-label={`${count} ${count === 1 ? "item needs" : "items need"} your attention`}
      className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold leading-none text-white ring-2 ring-white ${className}`}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
