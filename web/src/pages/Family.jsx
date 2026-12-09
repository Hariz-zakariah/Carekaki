import { useState } from "react";
// Family access, HealthHub-style.
// Grandma's phone: requests come in, she taps Allow (or Ask Carekaki does it after she says yes).
// Daniel's phone: he asks for access and waits; once allowed he can view her info.
// No OTP sharing: scammers trick seniors into reading out OTPs, so approval is one tap in her own app.
import { Link } from "react-router-dom";
import { Button, Card, PageHeader } from "../components/ui.jsx";
import { Icon } from "../components/icons.jsx";
import { useAssistant } from "../components/assistant.jsx";
import StatusLight from "../components/StatusLight.jsx";
import {
  NOT_ALLOWED,
  PERMISSIONS,
  accessStatus,
  allowRequest,
  danielAllowed,
  danielRequested,
  declineRequest,
  removePerson,
  requestAccess,
  resetAccess,
  useDemo,
} from "../components/demoState.js";

// Decorative QR-style pattern (not a real code).
const BITS = "111101111100100001101101101100100001111101111000010000101011010011100101110101101";

function QrCard({ title, text }) {
  return (
    <Card>
      <div className="flex items-center gap-4">
        <div role="img" aria-label="QR code" className="grid h-26 w-26 flex-none grid-cols-9 gap-0.5 rounded-xl border-[1.5px] border-line p-1.5">
          {BITS.split("").map((b, i) => (
            <span key={i} className={b === "1" ? "rounded-[1px] bg-ink" : ""} />
          ))}
        </div>
        <div>
          <p className="font-extrabold">{title}</p>
          <p className="mt-1 text-[13px] leading-snug text-muted">{text}</p>
        </div>
      </div>
    </Card>
  );
}

// Find someone by their mobile number or NRIC, then send them a request.
// Demo: Grandma is found with 9000 1234, S****567A or "aminah".
function AddPerson() {
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const send = (e) => {
    e.preventDefault();
    const q = query.toLowerCase().replace(/[\s+-]/g, "");
    if (!/90001234|567a|aminah/.test(q)) {
      setError("No Carekaki account found. Check the number, or scan their QR code instead.");
      return;
    }
    requestAccess();
  };
  return (
    <Card title="Add someone you care for">
      <form onSubmit={send} className="space-y-3">
        <label className="block text-sm font-semibold">
          Their mobile number or NRIC
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setError("");
            }}
            className="mt-1 h-12 w-full rounded-xl border-[1.5px] border-line px-3 text-base font-normal"
          />
        </label>
        {error && <p className="rounded-xl bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
        <Button type="submit" className="h-12 w-full text-base">
          Send request
        </Button>
        <p className="text-xs text-muted">They see your request in their own Carekaki app and choose whether to allow it.</p>
      </form>
    </Card>
  );
}

// What a family member can and can't do. Money and identity always stay with the owner.
function AccessLists({ who }) {
  return (
    <div className="mb-3 space-y-3 text-sm">
      <div>
        <p className="mb-2 font-bold">{who} can:</p>
        <ul className="space-y-2">
          {PERMISSIONS.map((p) => (
            <li key={p} className="flex items-center gap-2.5">
              <Icon name="check" size={20} strokeWidth={2.4} className="shrink-0 text-brand" />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-2 font-bold">{who} can't (keeps you safe from scams):</p>
        <ul className="space-y-2 text-muted">
          {NOT_ALLOWED.map((p) => (
            <li key={p} className="flex items-center gap-2.5">
              <Icon name="close" size={20} strokeWidth={2.4} className="shrink-0 text-rose-700" />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function DanielView({ access }) {
  const status = accessStatus(access);
  const allowed = status === "allowed";
  const waiting = status === "pending";
  if (status === "none") {
    return (
      <>
        <PageHeader title="People you care for" />
        <p className="text-sm text-muted">You haven't added anyone yet.</p>
        <AddPerson />
        <QrCard title="With them in person?" text="Scan their family QR code in their Carekaki app. They still tap Allow." />
      </>
    );
  }
  return (
    <>
      <PageHeader title="People you care for" />
      <Card>
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-lg font-extrabold text-brand">G</span>
          <div className="flex-1">
            <p className="flex items-center gap-2 text-[17px] font-extrabold">
              Grandma (Siti Aminah) <StatusLight status={status} />
            </p>
          </div>
        </div>
        <div className="mt-3">
          {allowed && <div className="mb-3"><AccessLists who="You" /></div>}
          {allowed ? (
            <Link to="/" className="flex h-12 items-center justify-center rounded-full bg-brand font-bold text-white">
              Go to Home to view her info
            </Link>
          ) : waiting ? (
            <p className="rounded-xl bg-mist p-3 text-sm text-muted">She will see your request in her Carekaki app and can tap Allow.</p>
          ) : (
            <Button className="h-12 w-full text-base" onClick={requestAccess}>
              Ask again
            </Button>
          )}
        </div>
      </Card>
    </>
  );
}

function GrandmaView({ access }) {
  const assistant = useAssistant();
  const allow = (r) => {
    allowRequest(r.id);
    if (assistant.guide) assistant.finish(`Done. ${r.name} can now see your info. You can remove this at any time.`);
  };
  return (
    <>
      <PageHeader title="Family access" />

      {access.requests.map((r, i) => (
        <div key={r.id} data-ai={i === 0 ? "access-request" : undefined}>
          <Card>
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e4ecf6] text-lg font-extrabold text-[#1d5c8c]">
                {r.name[0]}
              </span>
              <div>
                <p className="text-[17px] font-extrabold">{r.name} wants access</p>
                <p className="text-[13px] text-muted">
                  {r.relation} · requested {r.at}
                </p>
              </div>
            </div>
            <AccessLists who="They" />
            <p className="mb-3 text-[13px] text-muted">You can remove access at any time.</p>
            <div className="flex gap-2.5">
              <Button data-ai={i === 0 ? "allow-request" : undefined} className="h-12 flex-1 text-base" onClick={() => allow(r)}>
                Allow
              </Button>
              <Button variant="secondary" className="h-12 w-28 text-base" onClick={() => declineRequest(r.id)}>
                Decline
              </Button>
            </div>
          </Card>
        </div>
      ))}

      <QrCard title="Add in person" text="Let family scan your code with their Carekaki app. You still tap Allow." />

      <section className="space-y-2.5">
        <h2 className="font-bold">Who can see your info</h2>
        {access.people.length === 0 && <p className="text-sm text-muted">Nobody yet.</p>}
        {access.people.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-[0_1px_2px_rgba(23,48,45,0.08)]">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f3e8f8] font-extrabold text-[#6b3fa0]">{p.name[0]}</span>
            <div className="flex-1">
              <p className="font-bold">
                {p.name}, {p.relation.toLowerCase()}
              </p>
              <p className="text-[13px] text-muted">Full access since {p.since}</p>
            </div>
            <Button variant="secondary" className="min-h-9 text-[13px]" onClick={() => removePerson(p.id)}>
              Remove
            </Button>
          </div>
        ))}
      </section>
    </>
  );
}

export default function Family() {
  const { phone, access } = useDemo();
  return (
    <>
      {phone === "daniel" ? <DanielView access={access} /> : <GrandmaView access={access} />}
      <button onClick={resetAccess} className="text-xs font-semibold text-muted underline">
        Reset demo access
      </button>
    </>
  );
}
