import { useEffect, useRef, useState } from "react";
import { api, fileUrl, fmtTime } from "../api.js";
import { Button, Chip, ErrorNote, useApi } from "../components/ui.jsx";

export default function Messages() {
  const { data, error, reload } = useApi("/messages", { poll: 4000 });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const bottom = useRef(null);
  // Braces matter: newer browsers return a Promise from scrollIntoView, and an effect must not return one.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setSendError("");
    try {
      await api("/messages/to-senior", { method: "POST", body: { text } });
      setText("");
      reload();
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold">Chat with Grandma</h1>
      <p className="text-sm text-stone-500">You type English. She hears it in her language. Her voice replies show here in English.</p>
      <ErrorNote error={error} />
      <div className="space-y-3">
        {(data || []).map((m) => {
          const mine = m.direction === "to_senior";
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl p-3 shadow-sm ${mine ? "bg-teal-700 text-white" : "bg-white"}`}>
                <p className="font-medium">{mine ? m.translated_text : m.translated_text || m.original_text}</p>
                <p className={`mt-1 text-sm ${mine ? "text-teal-100" : "text-stone-500"}`}>{m.original_text}</p>
                {m.audio_path && <audio controls src={fileUrl(`/audio/${m.audio_path}`)} className="mt-2 h-8 w-full" />}
                <div className="mt-1 flex items-center gap-2 text-xs opacity-70">
                  {fmtTime(m.created_at)} {!mine && <Chip value={m.category} />}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      <form onSubmit={send} className="sticky bottom-20 flex gap-2 rounded-2xl bg-white p-2 shadow">
        <input className="flex-1 rounded-xl border p-2" placeholder="Message in English…" value={text}
          onChange={(e) => setText(e.target.value)} />
        <Button type="submit" disabled={sending}>{sending ? "…" : "Send"}</Button>
      </form>
      <ErrorNote error={sendError} />
    </>
  );
}
