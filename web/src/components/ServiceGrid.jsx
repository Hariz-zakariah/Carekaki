import { Link } from "react-router-dom";
import { Icon } from "./icons.jsx";
import { HOME_SERVICES, SERVICES } from "./services.js";
import { useAssistant } from "./assistant.jsx";
import { useDemo } from "./demoState.js";
import { Badge, useBadges } from "./badges.jsx";

// items: a custom list (e.g. the services shared with a caregiver).
export default function ServiceGrid({ all = false, items }) {
  const assistant = useAssistant();
  const { proxy, nickname } = useDemo();
  const { counts } = useBadges();
  const tile = (s) => (
    <>
      <span className="relative flex h-13 w-13 items-center justify-center rounded-2xl bg-white text-brand shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
        <Icon name={s.icon} />
        {!(proxy && s.ownerOnly) && <Badge count={counts[s.to]} className="absolute -right-1.5 -top-1.5" />}
      </span>
      <span className="text-center text-xs font-semibold">{s.label}</span>
    </>
  );
  return (
    <div className="grid grid-cols-4 gap-x-2 gap-y-4">
      {(items || (all ? SERVICES : HOME_SERVICES)).map((s) =>
        proxy && s.ownerOnly ? (
          <div
            key={s.label}
            aria-disabled="true"
            title={`Only ${nickname} can use this in their own account`}
            className="flex cursor-not-allowed flex-col items-center gap-1.5 opacity-35 grayscale"
          >
            {tile(s)}
          </div>
        ) : s.ask ? (
          <button
            key={s.label}
            onClick={() => {
              assistant.setOpen(true);
              assistant.handle(s.ask);
            }}
            className="flex flex-col items-center gap-1.5"
          >
            {tile(s)}
          </button>
        ) : (
          <Link key={s.label} to={s.to} className="flex flex-col items-center gap-1.5">
            {tile(s)}
          </Link>
        )
      )}
    </div>
  );
}
