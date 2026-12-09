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

function DanielView({ access }) {
  const status = accessStatus(access);
  const allowed = status === "allowed";
  const waiting = status === "pending";
  return (
    <>
      <PageHeader title="People you care for" subtitle="Daniel's phone" />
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
          {allowed ? (
            <Link to="/" className="flex h-12 items-center justify-center rounded-full bg-brand font-bold text-white">
              Go to Home to view her info
            </Link>
          ) : waiting ? (
            <p className="rounded-xl bg-mist p-3 text-sm text-muted">She will see your request in her Carekaki app and can tap Allow.</p>
          ) : (
            <Button className="h-12 w-full text-base" onClick={requestAccess}>
              {status === "rejected" ? "Ask again" : "Ask for access"}
            </Button>
          )}
        </div>
      </Card>
      <QrCard title="With her in person?" text="Scan her family QR code in her Carekaki app. She still taps Allow." />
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
      <PageHeader title="Family access" subtitle="Grandma's phone" />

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
            <p className="mb-2 text-sm font-bold">They will be able to:</p>
            <ul className="mb-3 space-y-2 text-sm">
              {PERMISSIONS.map((p) => (
                <li key={p} className="flex items-center gap-2.5">
                  <Icon name="check" size={20} strokeWidth={2.4} className="text-brand" />
                  {p}
                </li>
              ))}
            </ul>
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
