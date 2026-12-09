// Profile (design C: hero + quick edits).
// - Big dark header with the person's name and "Verified with Singpass".
// - Four quick-edit tiles: Mobile, Email, Telegram, Payment (tap to change).
// - Preferred language: the ONE place to change language (whole app + Telegram reminders where possible).
// - Care details from the app's own data (/today).
// - Personal particulars come from Singpass Myinfo, so they can't be edited here.
// - Log out at the very bottom.
// SYNTHETIC sample people. NRICs are masked on purpose and are not real.
// MOCK: contact and payment edits are saved on this phone only (localStorage).
import { useState } from "react";
import { logout, useDemo } from "../components/demoState.js";
import { ErrorNote, SectionTitle, useApi } from "../components/ui.jsx";
import { Icon } from "../components/icons.jsx";
import { LogoArc } from "../components/Logo.jsx";
import { Link } from "react-router-dom";
import { LANGUAGES, setLang, useLang } from "../components/i18n.js";
import { api } from "../api.js";

// Languages the Telegram bot can send reminders in.
const REMINDER_LANGS = { en: "English", zh: "中文", ms: "Bahasa Melayu", ta: "தமிழ்" };

const PEOPLE = {
  grandma: {
    particulars: [
      ["Full name", "Siti Aminah binte Abdullah"],
      ["NRIC", "S****567A"],
      ["Date of birth", "14 Mar 1945"],
      ["Citizenship", "Singapore Citizen"],
      ["Registered address", "Blk 123 Bedok North Ave 3, #05-67, Singapore 460123"],
    ],
    contact: { mobile: "+65 9000 1234", email: "aminah.demo@example.com", telegram: "@aminah_carekaki" },
    payments: [{ id: "visa", label: "Visa ending 4417", sub: "Expires 08/28" }],
  },
  daniel: {
    particulars: [
      ["Full name", "Daniel Tan Wei Ming"],
      ["NRIC", "T****821C"],
      ["Date of birth", "2 Aug 1992"],
      ["Citizenship", "Singapore Citizen"],
      ["Registered address", "Blk 456 Tampines St 42, #08-12, Singapore 520456"],
    ],
    contact: { mobile: "+65 9000 5678", email: "daniel.demo@example.com", telegram: "@danieltan_ck" },
    payments: [{ id: "master", label: "Mastercard ending 2081", sub: "Expires 11/27" }],
  },
};

const CONTACT_FIELDS = {
  mobile: { label: "Mobile", icon: "phone", type: "tel", hint: "We'll send a code to this number to confirm it's yours." },
  email: { label: "Email", icon: "mail", type: "email", hint: "Used for appointment letters and receipts." },
  telegram: { label: "Telegram", icon: "send", type: "text", hint: "Medicine reminders and voice notes are sent here." },
};

// Saved on this phone (mock). Falls back to the sample values.
function useSaved(key, fallback) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  });
  const save = (v) => {
    localStorage.setItem(key, JSON.stringify(v));
    setValue(v);
  };
  return [value, save];
}

export default function Profile() {
  const { data, error, reload } = useApi("/today");
  const { phone } = useDemo();
  const person = PEOPLE[phone] || PEOPLE.grandma;
  const [contact, setContact] = useSaved(`carekaki-contact-${phone}`, person.contact);
  const [payments, setPayments] = useSaved(`carekaki-pay-${phone}`, person.payments);
  const [editing, setEditing] = useState(null);
  const { lang, t } = useLang();
  const [telegramOn] = useState(localStorage.getItem("carekaki-remind-telegram") !== "off");

  if (error) return <ErrorNote error={error} />;
  if (!data) return <p className="text-muted">Loading…</p>;
  const { senior, caregiver } = data;
  const fullName = person.particulars[0][1];
  const reminderLang = REMINDER_LANGS[senior.preferred_language] || "English";
  const appLang = LANGUAGES.find((l) => l.id === lang) || LANGUAGES[0];

  return (
    <>
      {/* Hero */}
      <header className="bg-night relative -mx-4 -mt-4 flex flex-col items-center gap-2.5 overflow-hidden px-5 pb-20 pt-10 text-center text-white">
        <LogoArc size={360} className="-left-36 -top-24" />
        <span className="relative flex h-21 w-21 items-center justify-center rounded-full bg-gold text-[34px] font-extrabold text-ink ring-4 ring-white/15">
          {fullName[0]}
        </span>
        <h1 className="relative text-2xl font-extrabold">{senior.name}</h1>
        <span className="relative inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[13px] font-bold text-[#d8ebe7]">
          <Icon name="lock" size={14} className="text-gold" /> Verified with Singpass
        </span>
      </header>

      <div className="relative -mt-16 space-y-5">
        {/* Quick edits */}
        <div className="grid grid-cols-2 gap-2.5">
          {Object.entries(CONTACT_FIELDS).map(([key, f]) => (
            <QuickTile
              key={key}
              icon={f.icon}
              label={f.label}
              value={key === "telegram" && !senior.telegram_chat_id ? `${contact[key]} · not linked` : contact[key]}
              onClick={() => setEditing(key)}
            />
          ))}
          <QuickTile icon="card" label="Payment" value={payments[0]?.label || "Add a method"} onClick={() => setEditing("payment")} />
        </div>

        {/* Settings: language, text size, reminders */}
        <Link to="/settings" className="flex items-center gap-3 rounded-[20px] bg-white p-3.5 shadow-[0_1px_3px_rgba(23,48,45,0.10)]">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-[#fbf1df] text-[#a06912]">
            <Icon name="settings" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-extrabold">{t("settings")}</span>
            <span className="block text-[13px] text-muted">{t("settingsSub")}</span>
          </span>
          <Icon name="chevron" className="text-[#8a9a97]" />
        </Link>

        <section className="space-y-2.5">
          <SectionTitle>{t("preferences")}</SectionTitle>
          <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_1px_3px_rgba(23,48,45,0.10)]">
            {/* The ONE place to choose a language: the whole app + Telegram reminders where possible */}
            <button onClick={() => setEditing("language")} className="flex w-full items-center gap-3 border-b border-[#eef2f1] px-3.5 py-3 text-left">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon name="globe" size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] text-muted">{t("prefLanguage")}</span>
                <span className="block text-base font-bold" data-no-translate>
                  {appLang.name}
                </span>
              </span>
              <Icon name="chevron" className="text-[#8a9a97]" />
            </button>
            <InfoRow
              icon="bell"
              label={t("reminderVoice")}
              value={telegramOn ? t("onTelegramIn", { lang: reminderLang }) : t("offWord")}
              last
            />
          </div>
        </section>

        <section className="space-y-2.5">
          <SectionTitle>Care details</SectionTitle>
          <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_1px_3px_rgba(23,48,45,0.10)]">
            <InfoRow icon="heart" label="Needs help with" value={`${senior.adl_help_count} daily activities`} />
            <InfoRow
              icon="clock"
              label={`Caregiver: ${caregiver.name}`}
              value={`${caregiver.work_days.replaceAll(",", " ")} · ${caregiver.work_start}–${caregiver.work_end}`}
              last
            />
          </div>
        </section>

        <section className="space-y-2.5">
          <SectionTitle
            right={
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-extrabold text-[#1f4f4a]">
                <Icon name="lock" size={12} strokeWidth={2.4} /> From Myinfo
              </span>
            }
          >
            Personal particulars
          </SectionTitle>
          <dl className="rounded-[20px] bg-white px-4 py-1 shadow-[0_1px_3px_rgba(23,48,45,0.10)]">
            {person.particulars.map(([k, v], i) => (
              <div key={k} className={`flex justify-between gap-4 py-2.5 ${i < person.particulars.length - 1 ? "border-b border-[#eef2f1]" : ""}`}>
                <dt className="flex-none text-sm text-muted">{k}</dt>
                <dd className="text-right text-[15px] font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="px-1 text-xs text-muted">These come from Singpass Myinfo, so nobody can change them in the app.</p>
        </section>

        <button
          onClick={logout}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#f2b8c2] bg-white text-[17px] font-extrabold text-[#b3123b]"
        >
          <Icon name="logout" size={20} /> Log out
        </button>
        <p className="text-center text-xs text-muted">All data in this demo is synthetic.</p>
      </div>

      {editing && editing !== "payment" && (
        <EditContact
          field={editing}
          value={contact[editing]}
          onSave={(v) => {
            setContact({ ...contact, [editing]: v });
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
      {editing === "language" && (
        <LanguageSheet
          current={lang}
          reminderLang={reminderLang}
          onPick={async (id) => {
            setLang(id);
            setEditing(null);
            // Reminders follow too, if the bot can speak that language.
            if (REMINDER_LANGS[id]) {
              await api("/senior/language", { method: "POST", body: { language: id } }).catch(() => {});
              reload();
            }
          }}
          onClose={() => setEditing(null)}
          t={t}
        />
      )}
      {editing === "payment" && (
        <EditPayment
          payments={payments}
          mobile={contact.mobile}
          onChange={setPayments}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function LanguageSheet({ current, reminderLang, onPick, onClose, t }) {
  return (
    <Sheet title={t("prefLanguage")} onClose={onClose}>
      <p className="text-sm text-muted">{t("prefLanguageSub")}</p>
      <div className="grid max-h-[50vh] grid-cols-2 gap-2.5 overflow-y-auto" role="radiogroup" data-no-translate>
        {LANGUAGES.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={current === l.id}
            onClick={() => onPick(l.id)}
            className={`min-h-15 rounded-2xl border-2 px-3.5 py-2 text-left ${current === l.id ? "border-[#e8a33d] bg-[#fbf1df]" : "border-line"}`}
          >
            <span className="block text-base font-extrabold leading-tight">{l.name}</span>
            {l.en !== l.name && <span className="block text-xs font-semibold text-muted">{l.en}</span>}
          </button>
        ))}
      </div>
      <p className="rounded-xl bg-mist p-3 text-xs text-muted">{t("reminderLangNote", { lang: reminderLang })}</p>
    </Sheet>
  );
}

function QuickTile({ icon, label, value, onClick }) {
  return (
    <button onClick={onClick} className="flex min-w-0 flex-col gap-2.5 rounded-[20px] bg-white p-3.5 text-left shadow-[0_1px_3px_rgba(23,48,45,0.10)]">
      <span className="flex items-center justify-between">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fdeed3] text-[#a8661a]">
          <Icon name={icon} size={20} />
        </span>
        <Icon name="edit" size={16} className="text-[#8a9a97]" />
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-extrabold">{label}</span>
        <span className="block truncate text-[13px] text-muted">{value}</span>
      </span>
    </button>
  );
}

function InfoRow({ icon, label, value, last }) {
  return (
    <div className={`flex items-center gap-3 px-3.5 py-3 ${last ? "" : "border-b border-[#eef2f1]"}`}>
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-brand-soft text-brand">
        <Icon name={icon} size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-muted">{label}</span>
        <span className="block text-base font-bold">{value}</span>
      </span>
    </div>
  );
}

function Sheet({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-xl flex-col justify-end bg-[rgba(8,20,19,0.55)]" onClick={onClose}>
      <section role="dialog" aria-label={title} className="space-y-4 rounded-t-[28px] bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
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

function EditContact({ field, value, onSave, onClose }) {
  const f = CONTACT_FIELDS[field];
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  const save = (e) => {
    e.preventDefault();
    const v = draft.trim();
    if (!v) return setError(`Please enter your ${f.label.toLowerCase()}.`);
    if (field === "email" && !/^\S+@\S+\.\S+$/.test(v)) return setError("That doesn't look like an email address.");
    if (field === "mobile" && v.replace(/\D/g, "").length < 8) return setError("Please enter an 8-digit mobile number.");
    onSave(field === "telegram" && !v.startsWith("@") ? `@${v}` : v);
  };
  return (
    <Sheet title={`Change ${f.label.toLowerCase()}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <label className="block text-sm font-bold">
          {f.label}
          <input
            type={f.type}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError("");
            }}
            autoFocus
            className="mt-1.5 h-13 w-full rounded-2xl border-[1.5px] border-line px-4 text-[17px] font-normal"
          />
        </label>
        <p className="text-sm text-muted">{f.hint}</p>
        {error && <p className="rounded-xl bg-rose-50 p-2.5 text-sm text-rose-800">{error}</p>}
        <button type="submit" className="h-14 w-full rounded-full bg-ink text-lg font-extrabold text-white">
          Save
        </button>
      </form>
    </Sheet>
  );
}

// MOCK: a real launch would add cards through the bank's secure page, never typed into Carekaki.
function EditPayment({ payments, mobile, onChange, onClose }) {
  const hasPayNow = payments.some((p) => p.id === "paynow");
  const makeDefault = (id) => onChange([...payments.filter((p) => p.id === id), ...payments.filter((p) => p.id !== id)]);
  const remove = (id) => onChange(payments.filter((p) => p.id !== id));
  return (
    <Sheet title="Payment methods" onClose={onClose}>
      <ul className="space-y-2.5">
        {payments.map((p, i) => (
          <li key={p.id} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-line p-3.5">
            <span className="bg-night flex h-9 w-13 flex-none items-end justify-end rounded-lg p-1 text-[10px] font-extrabold text-gold">
              {p.id === "paynow" ? "PAY" : "CARD"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{p.label}</span>
              <span className="block text-[13px] text-muted">{i === 0 ? `Default · ${p.sub}` : p.sub}</span>
            </span>
            {i > 0 && (
              <button onClick={() => makeDefault(p.id)} className="rounded-full px-2 py-1 text-[13px] font-extrabold text-brand">
                Make default
              </button>
            )}
            {payments.length > 1 && (
              <button onClick={() => remove(p.id)} aria-label={`Remove ${p.label}`} className="flex h-9 w-9 items-center justify-center rounded-full text-rose-700 hover:bg-rose-50">
                <Icon name="close" size={18} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!hasPayNow && (
        <button
          onClick={() => onChange([...payments, { id: "paynow", label: "PayNow", sub: `Linked to ${mobile}` }])}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-dashed border-brand font-extrabold text-brand"
        >
          <Icon name="plus" size={20} /> Add PayNow
        </button>
      )}
      <p className="rounded-xl bg-mist p-3 text-xs text-muted">
        Demo only. A real launch adds cards through your bank's secure page. Carekaki never asks for your card number or OTP.
      </p>
    </Sheet>
  );
}
