import { useCallback, useEffect, useState } from "react";
import { useDemo } from "./demoState.js";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Icon } from "./icons.jsx";

export function Card({ title, action, children, className = "" }) {
  return (
    <section className={`rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(23,48,45,0.08)] ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between">
          {title && <h2 className="text-base font-bold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const CHIP = {
  taken: "bg-emerald-100 text-emerald-800",
  sent: "bg-sky-100 text-sky-800",
  scheduled: "bg-stone-100 text-stone-600",
  not_taken: "bg-amber-100 text-amber-800",
  missed: "bg-rose-100 text-rose-800",
  NEW: "bg-emerald-100 text-emerald-800",
  CHANGED: "bg-amber-100 text-amber-800",
  STOPPED: "bg-rose-100 text-rose-800",
  SAME: "bg-stone-100 text-stone-600",
  SYMPTOM: "bg-rose-100 text-rose-800",
  QUESTION: "bg-sky-100 text-sky-800",
  TAKEN: "bg-emerald-100 text-emerald-800",
  NOT_TAKEN: "bg-amber-100 text-amber-800",
  draft: "bg-amber-100 text-amber-800",
  confirmed: "bg-emerald-100 text-emerald-800",
};

export function Chip({ value }) {
  if (!value) return null;
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CHIP[value] || "bg-stone-100 text-stone-600"}`}>
      {String(value).replace("_", " ").toLowerCase()}
    </span>
  );
}

export function Button({ children, variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-brand text-white hover:bg-brand-dark",
    dark: "bg-ink text-white hover:bg-black",
    secondary: "border border-line bg-white text-ink hover:bg-mist",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
  };
  return (
    <button
      className={`min-h-11 rounded-full px-4 py-2 text-sm font-bold transition disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>;
}

// Load JSON from the backend; optional polling so new replies appear on their own.
export function useApi(path, { poll } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const reload = useCallback(() => {
    api(path)
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((e) => setError(`${e.message}. Is the backend running?`));
  }, [path]);
  useEffect(() => {
    reload();
    if (!poll) return undefined;
    const id = setInterval(reload, poll);
    return () => clearInterval(id);
  }, [reload, poll]);
  return { data, error, reload };
}

// White bar at the top of inner pages, with an optional back link.
export function PageHeader({ title, subtitle, back }) {
  // Looking after someone: back goes to their page, not your own Services.
  const { proxy } = useDemo();
  // (Pages that say back="/services" mean "the services list", which for them is their page.)
  if (back === undefined || back === "/services") back = proxy ? "/caring" : "/services";
  return (
    <header className="-mx-4 -mt-4 mb-1 flex items-center gap-2 border-b border-line bg-white px-3 py-3">
      {back && (
        <Link to={back} aria-label="Back" className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-mist">
          <Icon name="back" />
        </Link>
      )}
      <div className={back ? "" : "px-1"}>
        <h1 className="text-lg font-extrabold">{title}</h1>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </div>
    </header>
  );
}

// Section title with a small gold bar (Grand evening touch).
export function SectionTitle({ children, right }) {
  return (
    <div className="flex items-center gap-2">
      <span className="h-4 w-1 rounded-full bg-[#e8a33d]" aria-hidden="true" />
      <h2 className="flex-1 text-[17px] font-extrabold">{children}</h2>
      {right}
    </div>
  );
}
