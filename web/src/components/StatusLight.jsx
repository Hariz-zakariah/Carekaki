// Access status as a coloured light. Hover (or long-press / screen reader) gives the words.
// green = has access · yellow = request pending · red = rejected or no access yet
const STYLES = {
  allowed: ["bg-emerald-500", "Access allowed"],
  pending: ["bg-amber-400", "Request pending"],
  invited: ["bg-amber-400", "Invited, waiting to accept"],
  rejected: ["bg-rose-600", "Request rejected"],
  none: ["bg-rose-600", "No access yet"],
};

export default function StatusLight({ status, className = "" }) {
  const [color, label] = STYLES[status] || STYLES.none;
  return (
    <span role="img" aria-label={label} className={`group relative inline-flex flex-none ${className}`}>
      <span className={`h-3 w-3 rounded-full ring-2 ring-white ${color}`} />
      <span className="pointer-events-none absolute right-0 top-5 z-50 hidden whitespace-nowrap shadow-lg rounded-lg bg-ink px-2 py-1 text-xs font-semibold text-white group-hover:block">
        {label}
      </span>
    </span>
  );
}
