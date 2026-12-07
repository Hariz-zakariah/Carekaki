import { useState } from "react";
import { api } from "../api.js";
import { Button, Card } from "./ui.jsx";

export default function DemoPanel({ onDone }) {
  const [reply, setReply] = useState("Saya dah makan ubat, tapi kepala rasa pening sikit.");
  const [status, setStatus] = useState("");
  const run = (label, fn) => async () => {
    setStatus(`${label}…`);
    try {
      await fn();
      setStatus(`${label}: done`);
      onDone();
    } catch (e) {
      setStatus(`${label}: ${e.message}`);
    }
  };
  return (
    <Card title="Demo controls" className="border-2 border-dashed border-teal-600">
      <div className="space-y-2">
        <Button className="w-full" onClick={run("Send reminder", () => api("/demo/send-reminder-now", { method: "POST" }))}>
          1. Send Grandma a reminder now
        </Button>
        <input
          className="w-full rounded-xl border border-stone-300 p-2"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
        />
        <Button
          variant="secondary"
          className="w-full"
          onClick={run("Simulate reply", () => api("/demo/simulate-reply", { method: "POST", body: { text: reply } }))}
        >
          2. Simulate Grandma's reply (backup for Telegram)
        </Button>
        <Button
          variant="secondary"
          className="w-full"
          onClick={run("Missed dose", () => api("/demo/time-travel-missed", { method: "POST" }))}
        >
          Show a missed-dose alert
        </Button>
        <Button variant="danger" className="w-full" onClick={run("Reset", () => api("/demo/reset", { method: "POST" }))}>
          Reset demo data
        </Button>
        {status && <p className="text-sm text-stone-600">{status}</p>}
      </div>
    </Card>
  );
}
