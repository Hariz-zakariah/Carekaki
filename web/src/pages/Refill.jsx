// Medicine refill, HealthHub-style: delivery (can be left at the door) or pharmacy pickup. MOCK.
import { useState } from "react";
import { api, fmtDay } from "../api.js";
import { Button, Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";

export default function Refill() {
  const { data, error, reload } = useApi("/refills");
  const [picked, setPicked] = useState(null);
  const [method, setMethod] = useState("delivery");
  const [address, setAddress] = useState("Blk 123 Bedok North Ave 3, #05-67, S460123");
  const [leave, setLeave] = useState(true);
  const [sendError, setSendError] = useState("");

  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;

  // can_refill is false for medicines that already have a refill on the way.
  const chosen = (picked ?? data.medicines.filter((m) => m.can_refill).map((m) => m.name)).filter(
    (n) => !data.medicines.find((m) => m.name === n)?.requested
  );
  const toggle = (name) => setPicked(chosen.includes(name) ? chosen.filter((n) => n !== name) : [...chosen, name]);
  const submit = async () => {
    setSendError("");
    try {
      await api("/refills", { method: "POST", body: { medicines: chosen, method, address, leave_at_door: leave } });
      setPicked([]);
      reload();
    } catch (e) {
      setSendError(e.message);
    }
  };

  return (
    <>
      <PageHeader title="Medicine refill" subtitle="Sample supply levels for the demo" />
      <Card title="Choose medicines">
        <ul className="divide-y divide-mist">
          {data.medicines.map((m) => (
            <li key={m.id}>
              <label className="flex min-h-12 items-center gap-3 py-2">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-[#2f6f68]"
                  checked={!m.requested && chosen.includes(m.name)}
                  disabled={m.requested}
                  onChange={() => toggle(m.name)}
                />
                <span className="flex-1">
                  <span className="block font-bold">{m.name} {m.strength}</span>
                  {m.requested ? (
                    <span className="block text-xs font-semibold text-brand">Refill on the way</span>
                  ) : (
                    <span className={`block text-xs ${m.days_left <= 7 ? "font-semibold text-amber-800" : "text-muted"}`}>
                      About {m.days_left} days left
                    </span>
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="How to get it">
        <div className="mb-3 grid grid-cols-2 gap-2">
          {[["delivery", "Deliver to home"], ["pickup", "Pick up at pharmacy"]].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setMethod(key)}
              aria-pressed={method === key}
              className={`min-h-12 rounded-full text-sm font-bold ${method === key ? "bg-ink text-white" : "border border-line bg-white"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {method === "delivery" ? (
          <div className="space-y-2">
            <label className="block text-sm font-semibold">
              Address
              <input className="mt-1 w-full rounded-xl border border-line p-2" value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[#2f6f68]" checked={leave} onChange={(e) => setLeave(e.target.checked)} />
              OK to leave at the door if no one is home
            </label>
          </div>
        ) : (
          <p className="text-sm text-muted">Ready at Bedok Polyclinic pharmacy in about 2 days.</p>
        )}
        <Button data-ai="send-refill" className="mt-3 w-full" disabled={!chosen.length} onClick={submit}>
          Request refill ({chosen.length})
        </Button>
        <ErrorNote error={sendError} />
      </Card>

      {data.requests.length > 0 && (
        <Card title="Your requests">
          <ul className="space-y-3">
            {data.requests.map((r) => (
              <li key={r.id} className="text-sm">
                <p className="font-bold">{r.medicines.join(", ")}</p>
                <p className="text-muted">
                  {r.status} · {r.method === "delivery" ? `delivery by ${fmtDay(r.ready_by)}` : `ready ${fmtDay(r.ready_by)} at ${r.pickup_at}`}
                  {r.leave_at_door && " · can leave at door"}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
