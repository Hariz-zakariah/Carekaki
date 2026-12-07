// Bills and payments, HealthHub-style. MOCK: no real money moves.
import { useState } from "react";
import { api, fmtDay } from "../api.js";
import { Button, Card, ErrorNote, PageHeader, useApi } from "../components/ui.jsx";

const METHODS = ["PayNow", "Card", "MediSave"];
const money = (n) => `$${Number(n).toFixed(2)}`;

function Bill({ b, onPaid }) {
  const [paying, setPaying] = useState(false);
  const [method, setMethod] = useState("PayNow");
  const [error, setError] = useState("");
  const pay = async () => {
    setError("");
    try {
      await api(`/bills/${b.id}/pay`, { method: "POST", body: { method } });
      setPaying(false);
      onPaid();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold">{b.institution}</p>
          <p className="text-sm text-muted">
            {b.description} · {fmtDay(b.date)}
          </p>
          {b.status === "due" ? (
            <p className="mt-1 text-xs font-semibold text-amber-800">Due by {fmtDay(b.due_date)}</p>
          ) : (
            <p className="mt-1 text-xs text-muted">
              Paid {fmtDay(b.paid_on)} by {b.method} · receipt {b.receipt}
            </p>
          )}
        </div>
        <p className="text-lg font-extrabold">{money(b.amount)}</p>
      </div>
      {b.status === "due" && !paying && (
        <Button data-ai={`pay-${b.id}`} className="mt-3 w-full" onClick={() => setPaying(true)}>
          Pay {money(b.amount)}
        </Button>
      )}
      {paying && (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-semibold">Pay with</p>
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                aria-pressed={method === m}
                className={`min-h-11 rounded-full text-sm font-bold ${method === m ? "bg-ink text-white" : "border border-line bg-white"}`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button data-ai={`confirm-pay-${b.id}`} className="flex-1" onClick={pay}>
              Confirm payment
            </Button>
            <Button variant="secondary" onClick={() => setPaying(false)}>Back</Button>
          </div>
        </div>
      )}
      <ErrorNote error={error} />
    </Card>
  );
}

export default function Payments() {
  const { data, error, reload } = useApi("/bills", { poll: 5000 });
  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;
  const due = data.bills.filter((b) => b.status === "due");
  const paid = data.bills.filter((b) => b.status === "paid");
  return (
    <>
      <PageHeader title="Bills and payments" subtitle="Sample bills for the demo" />
      <div className="rounded-2xl bg-brand p-4 text-white">
        <p className="text-sm opacity-90">Outstanding</p>
        <p className="text-3xl font-extrabold">{money(data.total_due)}</p>
        <p className="text-sm opacity-90">{due.length} {due.length === 1 ? "bill" : "bills"} to pay</p>
      </div>
      {due.map((b) => <Bill key={b.id} b={b} onPaid={reload} />)}
      {paid.length > 0 && <h2 className="pt-2 font-bold">Paid</h2>}
      {paid.map((b) => <Bill key={b.id} b={b} onPaid={reload} />)}
    </>
  );
}
