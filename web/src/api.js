// The backend runs on port 8000 of the same computer that serves this page.
// On a phone over Wi-Fi, location.hostname is the laptop's IP, so this still works.
export const API_URL =
  import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8000`;

export async function api(path, { method = "GET", body, form } = {}) {
  const options = { method };
  if (form) options.body = form;
  else if (body !== undefined) {
    options.body = JSON.stringify(body);
    options.headers = { "Content-Type": "application/json" };
  }
  const res = await fetch(API_URL + path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${res.status})`);
  return data;
}

export const fileUrl = (path) => (path ? API_URL + path : null);

export const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });

export const fmtDay = (iso) =>
  new Date(iso).toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short" });
