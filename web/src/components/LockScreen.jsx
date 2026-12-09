// HealthHub-style quick access: 6-digit passcode or biometrics.
// MOCK: any 6 digits work, and "Use Face ID / fingerprint" unlocks straight away.
import { useState } from "react";
import { Icon } from "./icons.jsx";
import { LogoArc, LogoMark } from "./Logo.jsx";

export default function LockScreen({ onUnlock }) {
  const [code, setCode] = useState("");
  const press = (d) => {
    const next = (code + d).slice(0, 6);
    setCode(next);
    if (next.length === 6) setTimeout(onUnlock, 250);
  };
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];
  return (
    <div className="bg-night fixed inset-0 z-[60] mx-auto flex max-w-xl flex-col items-center justify-between overflow-hidden px-6 pb-10 pt-16 text-white">
      <LogoArc className="-right-44 top-24" />
      <div className="relative text-center">
        <LogoMark size={64} onDark className="mx-auto mb-2" />
        <p className="text-2xl font-extrabold">Carekaki</p>
        <p className="mt-2 text-night-text">Enter your 6-digit passcode</p>
        <div className="mt-5 flex justify-center gap-3" aria-label={`${code.length} of 6 digits entered`}>
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 border-gold ${i < code.length ? "bg-gold" : ""}`} />
          ))}
        </div>
      </div>
      <div className="relative grid w-full max-w-xs grid-cols-3 gap-3">
        {keys.map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              onClick={() => (k === "del" ? setCode(code.slice(0, -1)) : press(k))}
              aria-label={k === "del" ? "Delete" : k}
              className="h-16 rounded-full border border-white/15 bg-white/[0.08] text-2xl font-bold active:bg-white/25"
            >
              {k === "del" ? "⌫" : k}
            </button>
          )
        )}
      </div>
      <button onClick={onUnlock} className="relative flex min-h-12 items-center gap-2 rounded-full bg-gold px-6 font-extrabold text-ink">
        <Icon name="profile" size={20} /> Use Face ID / fingerprint
      </button>
    </div>
  );
}
