import { getDemo } from "./components/demoState.js";

// Locally, the backend runs on port 8000 of the same computer that serves this page
// (on a phone over Wi-Fi, location.hostname is the laptop's IP, so this still works).
// Online (Render), VITE_API_URL is the backend's address; a bare host name gets https:// added.
const configured = import.meta.env.VITE_API_URL;
export const API_URL = configured
  ? /^https?:\/\//.test(configured)
    ? configured
    : `https://${configured}`
  : `${window.location.protocol}//${window.location.hostname}:8000`;

export async function api(path, { method = "GET", body, form, timeout = 30000 } = {}) {
  // X-Profile tells the backend whose data to use (grandma | daniel).
  // X-Viewer is who is looking: a caregiver on her account doesn't see what she keeps private.
  const { subject, phone } = getDemo();
  const options = { method, headers: { "X-Profile": subject, "X-Viewer": phone } };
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

// Open a file that needs the X-Profile / X-Viewer headers (a plain link can't send them).
export async function openFile(path) {
  const { subject, phone } = getDemo();
  const tab = window.open("", "_blank");
  const res = await fetch(API_URL + path, { headers: { "X-Profile": subject, "X-Viewer": phone } });
  if (!res.ok) {
    tab?.close();
    throw new Error("Can't open this file.");
  }
  const url = URL.createObjectURL(await res.blob());
  if (tab) tab.location.href = url;
  else window.location.href = url;
}

// Dates and times follow the app language.
const LOCALES = { en: "en-SG", zh: "zh-SG", ms: "ms-SG", ta: "ta-SG", yue: "zh-SG", hi: "hi-IN", bn: "bn-IN", id: "id-ID", tl: "fil-PH", my: "my-MM" };
const locale = () => LOCALES[localStorage.getItem("carekaki-lang")] || "en-SG";

export const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });

export const fmtDay = (iso) =>
  new Date(iso).toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" });
