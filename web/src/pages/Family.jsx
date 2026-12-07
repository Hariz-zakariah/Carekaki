import { useState } from "react";
import { Card, ErrorNote, useApi, Button } from "../components/ui.jsx";

const LANGS = { zh: "Mandarin", ms: "Malay", ta: "Tamil", en: "English" };

export default function Family() {
  const { data, error } = useApi("/today");
  const [demo, setDemo] = useState(localStorage.getItem("carekaki-demo") === "1");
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
      <h1 className="text-2xl font-bold">Family profile</h1>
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
      <Card title="Demo mode">
        <p className="mb-2 text-sm text-stone-600">Shows the stage controls on the Today page.</p>
        <Button variant={demo ? "danger" : "secondary"} onClick={toggleDemo}>{demo ? "Turn off" : "Turn on"}</Button>
      </Card>
      <p className="text-center text-xs text-stone-500">All data in this demo is synthetic.</p>
    </>
  );
}
