import { getDemo } from "./components/demoState.js";

// The backend runs on port 8000 of the same computer that serves this page.
// On a phone over Wi-Fi, location.hostname is the laptop's IP, so this still works.
export const API_URL =
  import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8000`;

export async function api(path, { method = "GET", body, form, timeout = 30000 } = {}) {
  // X-Profile tells the backend whose data to use (grandma | daniel).
  const options = { method, headers: { "X-Profile": getDemo().subject } };
  if (form) options.body = form;
  else if (body !== undefined) {
    options.body = JSON.stringify(body);
    options.headers["Content-Type"] = "application/json";
  }
  // Never hang forever: give up after `timeout` ms with a clear message.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  options.signal = controller.signal;
  let res;
  try {
    res = await fetch(API_URL + path, options);
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "The server took too long to answer." : "Can't reach the backend. Is it running?");
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${res.status})`);
  return data;
}

export const fileUrl = (path) => (path ? API_URL + path : null);

// Dates and times follow the app language.
const LOCALES = { en: "en-SG", zh: "zh-SG", ms: "ms-SG", ta: "ta-SG", yue: "zh-SG", hi: "hi-IN", bn: "bn-IN", id: "id-ID", tl: "fil-PH", my: "my-MM" };
const locale = () => LOCALES[localStorage.getItem("carekaki-lang")] || "en-SG";

export const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });

export const fmtDay = (iso) =>
  new Date(iso).toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" });
