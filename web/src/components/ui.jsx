import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";

export function Card({ title, action, children, className = "" }) {
  return (
    <section className={`rounded-2xl bg-white p-4 shadow-sm ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between">
          {title && <h2 className="text-base font-semibold text-stone-800">{title}</h2>}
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
    primary: "bg-teal-700 text-white hover:bg-teal-800",
    secondary: "bg-stone-100 text-stone-800 hover:bg-stone-200",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
  };
  return (
    <button
      className={`rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${styles[variant]} ${className}`}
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
