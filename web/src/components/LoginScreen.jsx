// Log in, like a real app. MOCK: two demo accounts.
// Two ways in (no passwords):
//  1. Singpass (MOCK: a real launch hands off to the Singpass app; here you pick a demo person)
//  2. Face ID / fingerprint (MOCK: only works on this phone after someone has logged in once,
//     like real banking and health apps)
import { useEffect, useState } from "react";
import { login } from "./demoState.js";
import { Logo, LogoArc, LogoMark } from "./Logo.jsx";
import { Icon } from "./icons.jsx";
import { LANGUAGES, setLang, useLang } from "./i18n.js";

const ACCOUNTS = {
  aminah: { phone: "grandma", name: "Siti Aminah" },
  daniel: { phone: "daniel", name: "Daniel Tan" },
};
const LAST = "carekaki-last-user"; // who last logged in on this phone (for Face ID)

export default function LoginScreen({ onLogin }) {
  const [sheet, setSheet] = useState(null); // null | "lang" | "singpass" | "bio"
  const { lang, t } = useLang();
  const last = ACCOUNTS[localStorage.getItem(LAST)] ? localStorage.getItem(LAST) : null;

  const enter = (key) => {
    localStorage.setItem(LAST, key);
    login(ACCOUNTS[key].phone);
    onLogin();
  };

  return (
    <div className="bg-night relative mx-auto flex min-h-screen max-w-xl flex-col overflow-hidden px-6 pb-8 pt-12 text-white">
      <LogoArc className="-right-40 top-10" />
      <div className="relative space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Logo size={40} onDark textClass="text-[22px]" />
          {/* Language menu (names stay in their own language) */}
          <button
            onClick={() => setSheet("lang")}
            data-no-translate
            aria-label={t("language")}
            className="flex h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3.5 text-sm font-extrabold"
          >
            <Icon name="globe" size={18} className="text-gold" />
            {LANGUAGES.find((l) => l.id === lang)?.name || "English"}
            <Icon name="chevron" size={16} className="rotate-90" />
          </button>
        </div>
        <h1 className="pt-5 text-[40px] font-extrabold leading-[1.1] tracking-tight">
          {t("loginPre")}
          <span className="text-gold">{t("loginEm")}</span>
          {t("loginPost")}
        </h1>
        <p className="text-base leading-relaxed text-night-text">{t("loginSub")}</p>
      </div>

      {/* Only Singpass and Face ID: no passwords to remember or be tricked into sharing. */}
      <div className="relative mt-auto space-y-3 pt-6">
        <h2 className="sr-only">Log in</h2>
        <button
          onClick={() => setSheet("singpass")}
          className="flex h-16 w-full items-center justify-center gap-2.5 rounded-full bg-white text-lg font-extrabold text-ink"
        >
          <Icon name="shield" size={24} className="text-rose-600" />
          {t("singpass")}
        </button>
        <button
          onClick={() => setSheet("bio")}
          className="flex h-16 w-full items-center justify-center gap-2.5 rounded-full border border-white/25 bg-white/[0.08] text-lg font-extrabold text-white"
        >
          <Icon name="fingerprint" size={26} className="text-gold" />
          {last ? `${t("faceId")} · ${ACCOUNTS[last].name.split(" ")[0]}` : t("faceId")}
        </button>
        <p className="pt-1 text-center text-[13px] text-night-text">{t("demoHint")}</p>
      </div>

      {sheet === "lang" && (
        <Sheet title={t("language")} onClose={() => setSheet(null)}>
          <div className="grid max-h-[60vh] grid-cols-2 gap-2.5 overflow-y-auto" role="radiogroup" data-no-translate>
            {LANGUAGES.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={lang === l.id}
                onClick={() => {
                  setLang(l.id);
                  setSheet(null);
                }}
                className={`min-h-15 rounded-2xl border-2 px-3.5 py-2 text-left ${lang === l.id ? "border-[#e8a33d] bg-[#fbf1df]" : "border-line"}`}
              >
                <span className="block text-base font-extrabold leading-tight">{l.name}</span>
                {l.en !== l.name && <span className="block text-xs font-semibold text-muted">{l.en}</span>}
              </button>
            ))}
          </div>
        </Sheet>
      )}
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
          <p className="text-[15px] text-muted">Log in once with Singpass. After that, you can use Face ID or your fingerprint on this phone.</p>
          <button onClick={onClose} className="mt-1 h-12 w-full rounded-full bg-ink font-bold text-white">
            OK
          </button>
        </div>
      )}
    </Sheet>
  );
}
