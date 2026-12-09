// Log in, like a real app. MOCK: two demo accounts, any password works.
// Three ways in:
//  1. Username + password
//  2. Singpass (MOCK: a real launch hands off to the Singpass app; here you pick a demo person)
//  3. Face ID / fingerprint (MOCK: only works on this phone after someone has logged in once,
//     like real banking and health apps)
import { useEffect, useState } from "react";
import { login } from "./demoState.js";
import { Logo, LogoArc, LogoMark } from "./Logo.jsx";
import { Icon } from "./icons.jsx";

const ACCOUNTS = {
  aminah: { phone: "grandma", name: "Siti Aminah" },
  daniel: { phone: "daniel", name: "Daniel Tan" },
};
const LAST = "carekaki-last-user"; // who last logged in on this phone (for Face ID)

export default function LoginScreen({ onLogin }) {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState(null); // null | "singpass" | "bio"
  const last = ACCOUNTS[localStorage.getItem(LAST)] ? localStorage.getItem(LAST) : null;

  const enter = (key) => {
    localStorage.setItem(LAST, key);
    login(ACCOUNTS[key].phone);
    onLogin();
  };

  const submit = (e) => {
    e.preventDefault();
    const key = user.trim().toLowerCase();
    if (!ACCOUNTS[key]) return setError("We couldn't find that account. Try aminah or daniel.");
    if (!password) return setError("Please enter your password.");
    enter(key);
  };

  const field =
    "mt-1.5 h-[52px] w-full rounded-2xl border border-white/25 bg-white/[0.07] px-4 text-[17px] text-white placeholder:text-white/40 focus:border-gold focus:outline-none";
  return (
    <div className="bg-night relative mx-auto flex min-h-screen max-w-xl flex-col overflow-hidden px-6 pb-8 pt-12 text-white">
      <LogoArc className="-right-40 top-10" />
      <div className="relative space-y-3">
        <Logo size={40} onDark textClass="text-[22px]" />
        <h1 className="pt-5 text-[40px] font-extrabold leading-[1.05] tracking-tight">
          Care that keeps you <span className="text-gold">independent.</span>
        </h1>
        <p className="text-base leading-relaxed text-night-text">Your own health, managed your way. Family can help, only when you say yes.</p>
      </div>

      <div className="relative mt-auto space-y-3 pt-6">
        <form onSubmit={submit} className="space-y-3 rounded-[28px] border border-white/15 bg-white/[0.08] p-5 backdrop-blur-sm">
          <h2 className="sr-only">Log in</h2>
          <label className="block text-sm font-bold text-[#d8ebe7]">
            Username
            <input value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" placeholder="e.g. aminah" className={field} />
          </label>
          <label className="block text-sm font-bold text-[#d8ebe7]">
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className={field} />
          </label>
          {error && <p className="rounded-xl bg-rose-100 p-2.5 text-sm font-semibold text-rose-900">{error}</p>}
          <button type="submit" className="h-14 w-full rounded-full bg-gold text-lg font-extrabold text-ink">
            Log in
          </button>
        </form>

        <div className="flex items-center gap-3 px-2 text-[13px] font-semibold text-night-text" aria-hidden="true">
          <span className="h-px flex-1 bg-white/20" /> or <span className="h-px flex-1 bg-white/20" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setSheet("singpass")}
            className="flex h-14 items-center justify-center gap-2 rounded-full bg-white text-[15px] font-extrabold text-ink"
          >
            <Icon name="shield" size={20} className="text-rose-600" />
            Singpass
          </button>
          <button
            onClick={() => setSheet("bio")}
            className="flex h-14 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/[0.08] text-[15px] font-extrabold text-white"
          >
            <Icon name="fingerprint" size={22} className="text-gold" />
            Face ID
          </button>
        </div>

        <p className="text-center text-[13px] text-night-text">
          Demo: <b className="text-white">aminah</b> (Grandma) or <b className="text-white">daniel</b> (grandson). Any password.
        </p>
      </div>

      {sheet === "singpass" && <SingpassSheet onPick={enter} onClose={() => setSheet(null)} />}
      {sheet === "bio" && <BiometricSheet who={last} onDone={() => enter(last)} onClose={() => setSheet(null)} />}
    </div>
  );
}

function Sheet({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-xl flex-col justify-end bg-[rgba(8,20,19,0.6)]" onClick={onClose}>
      <section role="dialog" aria-label={title} className="space-y-4 rounded-t-[28px] bg-white p-5 pb-8 text-ink" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center">
          <h2 className="flex-1 text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-mist">
            <Icon name="close" size={22} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

// MOCK Singpass: a real launch opens the Singpass app to approve. Here you pick a demo person.
function SingpassSheet({ onPick, onClose }) {
  const [waiting, setWaiting] = useState(null);
  const pick = (key) => {
    setWaiting(key);
    setTimeout(() => onPick(key), 1200);
  };
  return (
    <Sheet title="Log in with Singpass" onClose={onClose}>
      {waiting ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <span className="h-12 w-12 animate-spin rounded-full border-4 border-mist border-t-rose-600" aria-hidden="true" />
          <p className="font-bold">Waiting for approval in the Singpass app…</p>
          <p className="text-sm text-muted">Signing in as {ACCOUNTS[waiting].name}</p>
        </div>
      ) : (
        <>
          <p className="text-[15px] text-muted">You'll approve the login in your Singpass app. Your NRIC and particulars come from Myinfo, so you don't have to type them.</p>
          <div className="space-y-2.5">
            {Object.entries(ACCOUNTS).map(([key, a]) => (
              <button key={key} onClick={() => pick(key)} className="flex w-full items-center gap-3 rounded-2xl border-[1.5px] border-line p-3.5 text-left hover:bg-mist">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-lg font-extrabold text-brand">{a.name[0]}</span>
                <span className="flex-1 font-bold">{a.name}</span>
                <Icon name="chevron" />
              </button>
            ))}
          </div>
          <p className="rounded-xl bg-mist p-3 text-xs text-muted">Demo only: pick a sample person. Carekaki is not connected to Singpass.</p>
        </>
      )}
    </Sheet>
  );
}

// MOCK Face ID / fingerprint: only after someone has logged in on this phone before.
function BiometricSheet({ who, onDone, onClose }) {
  const [scanning, setScanning] = useState(Boolean(who));
  useEffect(() => {
    if (!who) return;
    const t = setTimeout(() => {
      setScanning(false);
      onDone();
    }, 1400);
    return () => clearTimeout(t);
  }, [who, onDone]);
  return (
    <Sheet title="Face ID / fingerprint" onClose={onClose}>
      {who ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-brand-soft text-brand">
            {scanning && <span className="absolute inset-0 animate-ping rounded-full bg-brand/20" aria-hidden="true" />}
            <Icon name="fingerprint" size={48} />
          </span>
          <p className="text-lg font-extrabold">Hold still…</p>
          <p className="text-sm text-muted">Logging in as {ACCOUNTS[who].name}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <LogoMark size={56} />
          <p className="text-lg font-extrabold">Not set up on this phone yet</p>
          <p className="text-[15px] text-muted">Log in once with your password or Singpass. After that, you can use Face ID or your fingerprint.</p>
          <button onClick={onClose} className="mt-1 h-12 w-full rounded-full bg-ink font-bold text-white">
            OK
          </button>
        </div>
      )}
    </Sheet>
  );
}
