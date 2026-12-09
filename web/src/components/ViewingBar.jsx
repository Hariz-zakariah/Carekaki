// Daniel's phone: shown on pages when he is viewing Grandma but she hasn't allowed access.
// Who you're viewing can only be changed on Home.
import { Link, useLocation } from "react-router-dom";
import { OWNER_ONLY_WHY, accessStatus, requestAccess } from "./demoState.js";
import StatusLight from "./StatusLight.jsx";

// What Daniel sees when he picks Grandma before she has allowed access.
export function LockedNotice({ access }) {
  const status = accessStatus(access);
  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
      <p className="flex items-center gap-2 font-bold">
        <StatusLight status={status} />
        {status === "rejected" ? "Grandma declined your request" : "Grandma hasn't given you access yet"}
      </p>
      <p className="text-sm text-muted">
        {status === "pending"
          ? "Your request is waiting. She will see it in her Carekaki app and can tap Allow."
          : "Ask her for access. She approves it with one tap in her own app."}
      </p>
      {status !== "pending" && (
        <button onClick={requestAccess} className="h-11 rounded-full bg-brand px-5 font-bold text-white">
          {status === "rejected" ? "Ask again" : "Ask for access"}
        </button>
      )}
      <Link to="/" className="block text-sm font-semibold text-brand underline">
        Go to Home to view your own info instead
      </Link>
      <p className="text-xs text-muted">Demo: log out, log in as <b>aminah</b>, then allow it under Family access.</p>
    </div>
  );
}

// Daniel viewing Grandma's account and opening something only she can use.
export function OwnerOnlyNotice() {
  const { pathname } = useLocation();
  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
      <p className="font-bold">Only Grandma can use this</p>
      <p className="text-sm text-muted">
        {OWNER_ONLY_WHY[pathname]} Switch to your own info on Home to use it for yourself.
      </p>
      <Link to="/" className="block text-sm font-semibold text-brand underline">
        Back to Home
      </Link>
    </div>
  );
}
