import { Link } from "react-router-dom";
import { Icon } from "./icons.jsx";
import { HOME_SERVICES, SERVICES } from "./services.js";
import { useAssistant } from "./assistant.jsx";
import { useDemo } from "./demoState.js";
import { Badge, useBadges } from "./badges.jsx";
import { useLang } from "./i18n.js";

// items: a custom list (e.g. the services shared with a caregiver).
export default function ServiceGrid({ all = false, items }) {
  const { t } = useLang();
  const assistant = useAssistant();
  const { proxy, nickname } = useDemo();
  const { counts } = useBadges();
  const tile = (s) => (
    <>
      {/* Hover: the tile lifts, gets a gold ring and its label turns gold */}
      <span className="relative flex h-13 w-13 items-center justify-center rounded-2xl bg-white text-brand shadow-[0_1px_2px_rgba(23,48,45,0.08)] transition-all duration-150 group-hover:-translate-y-0.5 group-hover:shadow-[0_6px_16px_rgba(23,48,45,0.16)] group-hover:ring-2 group-hover:ring-[#f2c06b] group-active:scale-95">
        <Icon name={s.icon} />
        {!(proxy && s.ownerOnly) && <Badge count={counts[s.to]} className="absolute -right-1.5 -top-1.5" />}
      </span>
      <span className="text-center text-xs font-semibold transition-colors group-hover:text-[#a06912]">{t(s.label)}</span>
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
            className="group flex flex-col items-center gap-1.5"
          >
            {tile(s)}
          </button>
        ) : (
          <Link key={s.label} to={s.to} className="group flex flex-col items-center gap-1.5">
            {tile(s)}
          </Link>
        )
      )}
    </div>
  );
}
