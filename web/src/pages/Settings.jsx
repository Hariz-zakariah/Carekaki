// Settings: text size and reminder switches. (Language lives in Profile > Preferred language.)
// Text size applies straight away and is saved on this phone.
// MOCK: the reminder switches are saved on this phone only (they don't pause the Telegram bot yet).
// Sharing: who sees her health information. Saved in the backend; only she can change it.
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { PageHeader, SectionTitle } from "../components/ui.jsx";
import { Icon } from "../components/icons.jsx";
import { TEXT_SIZES, setTextSize, useLang } from "../components/i18n.js";

function Toggle({ label, on, onChange, t }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center gap-3 rounded-2xl px-1 py-3 text-left"
    >
      <span className="flex-1 text-base font-bold">{label}</span>
      <span className="text-sm font-bold text-muted">{on ? t("on") : t("off")}</span>
      <span className={`relative h-8 w-14 flex-none rounded-full transition-colors ${on ? "bg-brand" : "bg-[#c9d5d2]"}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
      </span>
    </button>
  );
}

function useSwitch(key) {
  const [on, setOn] = useState(localStorage.getItem(key) !== "off");
  return [on, (v) => {
    localStorage.setItem(key, v ? "on" : "off");
    setOn(v);
  }];
}

// Her choices: may her GP see her Carekaki summary, and does her caregiver get the doctor's
// visit notes and papers (MC, memo...)?
function Sharing({ card, t }) {
  const [sharing, setSharing] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/senior/sharing")
      .then(setSharing)
      .catch((e) => setError(e.message));
  }, []);
  const change = (key) => async (on) => {
    setSharing({ ...sharing, [key]: on });
    try {
      setSharing(await api("/senior/sharing", { method: "POST", body: { [key]: on } }));
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <section className="space-y-2.5">
      <SectionTitle>Sharing</SectionTitle>
      <div className={`${card} divide-y divide-[#eef2f1] px-3 py-1`}>
        {sharing && (
          <>
            <Toggle label="Let my GP clinic see my Carekaki summary" on={sharing.share_with_gp} onChange={change("share_with_gp")} t={t} />
            <Toggle
              label="Send my doctor's notes and papers to my caregivers"
              on={sharing.share_papers_with_caregiver}
              onChange={change("share_papers_with_caregiver")}
              t={t}
            />
          </>
        )}
        {error && <p className="py-3 text-sm text-rose-700">{error}</p>}
      </div>
    </section>
  );
}

export default function Settings() {
  const { size, t } = useLang();
  const [telegram, setTelegram] = useSwitch("carekaki-remind-telegram");
  const [inApp, setInApp] = useSwitch("carekaki-remind-app");
  const card = "rounded-[20px] bg-white p-3 shadow-[0_1px_3px_rgba(23,48,45,0.10)]";

  return (
    <>
      <PageHeader title={t("settings")} back="/profile" />

      <section className="space-y-2.5 pt-2">
        <SectionTitle>{t("textSize")}</SectionTitle>
        <div className={card}>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("textSize")}>
            {TEXT_SIZES.map((s, i) => {
              const on = s.id === size;
              return (
                <button
                  key={s.id}
                  role="radio"
                  aria-checked={on}
                  onClick={() => setTextSize(s.id)}
                  className={`flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 font-bold ${
                    on ? "border-[#e8a33d] bg-[#fbf1df]" : "border-line bg-white"
                  }`}
                >
                  <span style={{ fontSize: `${18 + i * 5}px` }} className="font-extrabold leading-none">
                    Aa
                  </span>
                  <span className="text-xs">{t(`size_${s.id}`)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="space-y-2.5">
        <SectionTitle>{t("reminders")}</SectionTitle>
        <div className={`${card} divide-y divide-[#eef2f1] px-3 py-1`}>
          <Toggle label={t("telegramReminders")} on={telegram} onChange={setTelegram} t={t} />
          <Toggle label={t("appReminders")} on={inApp} onChange={setInApp} t={t} />
        </div>
      </section>
      <Sharing card={card} t={t} />
    </>
  );
}
