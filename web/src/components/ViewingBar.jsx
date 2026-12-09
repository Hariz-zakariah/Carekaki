// Notices shown when you're viewing someone else's account.
// Who you're viewing can only be changed on Home.
import { Link, useLocation } from "react-router-dom";
import { OWNER_ONLY_WHY, useDemo } from "./demoState.js";
import StatusLight from "./StatusLight.jsx";

// Shown if someone switched to a person who hasn't allowed them (normally not reachable).
export function LockedNotice() {
  const { link, nickname } = useDemo();
  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
      <p className="flex items-center gap-2 font-bold">
        <StatusLight status={link} />
        {nickname} hasn't given you access
      </p>
      <Link to="/family" className="block text-sm font-semibold text-brand underline">
        Open Family & Carers
      </Link>
    </div>
  );
}

// Viewing someone else's account and opening something only she can use.
export function OwnerOnlyNotice() {
  const { pathname } = useLocation();
  const { nickname } = useDemo();
  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
      <p className="font-bold">Only {nickname} can use this</p>
      <p className="text-sm text-muted">
        {OWNER_ONLY_WHY[pathname]} Switch to your own info on Home to use it for yourself.
      </p>
      <Link to="/" className="block text-sm font-semibold text-brand underline">
        Back to Home
      </Link>
    </div>
  );
}
