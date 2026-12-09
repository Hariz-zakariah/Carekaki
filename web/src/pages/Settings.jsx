// Settings: app language, text size, and reminder switches.
// Language and text size apply straight away and are saved on this phone.
// MOCK: the reminder switches are saved on this phone only (they don't change the Telegram bot yet).
import { useState } from "react";
import { PageHeader, SectionTitle } from "../components/ui.jsx";
import { Icon } from "../components/icons.jsx";
import { LANGUAGES, TEXT_SIZES, setLang, setTextSize, useLang } from "../components/i18n.js";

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

export default function Settings() {
  const { lang, size, t } = useLang();
  const [meds, setMeds] = useSwitch("carekaki-remind-meds");
  const [appts, setAppts] = useSwitch("carekaki-remind-appts");
  const card = "rounded-[20px] bg-white p-3 shadow-[0_1px_3px_rgba(23,48,45,0.10)]";

  return (
    <>
      <PageHeader title={t("settings")} back="/profile" />

      <section className="space-y-2.5 pt-2">
        <SectionTitle>{t("appLanguage")}</SectionTitle>
        {/* Language names stay in their own language */}
        <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t("appLanguage")} data-no-translate>
          {LANGUAGES.map((l) => {
            const on = l.id === lang;
            return (
              <button
                key={l.id}
                role="radio"
                aria-checked={on}
                onClick={() => setLang(l.id)}
                className={`flex min-h-16 items-center justify-between gap-2 rounded-2xl border-2 px-4 py-2 text-left ${
                  on ? "border-[#e8a33d] bg-[#fbf1df]" : "border-line bg-white"
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-lg font-extrabold leading-tight">{l.name}</span>
                  {l.en !== l.name && <span className="block text-xs font-semibold text-muted">{l.en}</span>}
                </span>
                {on && <Icon name="check" size={22} strokeWidth={2.8} className="flex-none text-[#a06912]" />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-2.5">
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
          <Toggle label={t("medReminders")} on={meds} onChange={setMeds} t={t} />
          <Toggle label={t("apptReminders")} on={appts} onChange={setAppts} t={t} />
        </div>
      </section>
    </>
  );
}
