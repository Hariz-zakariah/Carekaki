import { useState } from "react";
import { setPhone, useDemo } from "../components/demoState.js";
import { Card, ErrorNote, PageHeader, useApi, Button } from "../components/ui.jsx";

const LANGS = { zh: "Mandarin", ms: "Malay", ta: "Tamil", en: "English" };

export default function Profile() {
  const { data, error } = useApi("/today");
  const [demo, setDemo] = useState(localStorage.getItem("carekaki-demo") === "1");
  const { phone } = useDemo();
  const [lockOn, setLockOn] = useState(localStorage.getItem("carekaki-lock") !== "off");
  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-stone-500">Loading…</p>;
  const { senior, caregiver } = data;

  const toggleDemo = () => {
    const next = !demo;
    localStorage.setItem("carekaki-demo", next ? "1" : "0");
    setDemo(next);
  };

  return (
    <>
      <PageHeader title="Profile" back={null} />
      <Card title="Demo: whose phone is this?">
        <p className="mb-3 text-sm text-muted">Switch to show each side of the story. Both use the same data.</p>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Whose phone">
          {[["grandma", "Grandma's phone"], ["daniel", "Daniel's phone"]].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setPhone(key)}
              aria-pressed={phone === key}
              className={`min-h-12 rounded-full text-sm font-bold ${phone === key ? "bg-brand text-white" : "border border-line bg-white"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>
      <Card title={`${senior.display_name} (${senior.name})`}>
        <dl className="grid grid-cols-2 gap-1 text-sm">
          <dt className="text-stone-500">Age</dt><dd>{senior.age}</dd>
          <dt className="text-stone-500">Language</dt><dd>{LANGS[senior.preferred_language]}</dd>
          <dt className="text-stone-500">Telegram</dt><dd>{senior.telegram_chat_id ? "Connected ✅" : "Not yet: she sends /start to the bot"}</dd>
          <dt className="text-stone-500">Needs help with</dt><dd>{senior.adl_help_count} daily activities</dd>
        </dl>
        <p className="mt-2 text-xs text-stone-500">Dialects (for example Hokkien) are not supported yet.</p>
      </Card>
      <Card title={`Caregiver: ${caregiver.name}`}>
        <p className="text-sm">Works {caregiver.work_days.replaceAll(",", " ")} · {caregiver.work_start}–{caregiver.work_end}</p>
      </Card>
      <Card title="App lock">
        <p className="mb-2 text-sm text-muted">Ask for a passcode or Face ID when the app opens (demo: any 6 digits).</p>
        <Button
          variant="secondary"
          onClick={() => {
            const off = localStorage.getItem("carekaki-lock") === "off";
            localStorage.setItem("carekaki-lock", off ? "on" : "off");
            setLockOn(off);
          }}
        >
          {lockOn ? "Turn off" : "Turn on"}
        </Button>
      </Card>
      <Card title="Demo mode">
        <p className="mb-2 text-sm text-stone-600">Shows the stage controls on the Today page.</p>
        <Button variant={demo ? "danger" : "secondary"} onClick={toggleDemo}>{demo ? "Turn off" : "Turn on"}</Button>
      </Card>
      <p className="text-center text-xs text-muted">All data in this demo is synthetic.</p>
    </>
  );
}
