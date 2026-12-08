// Demo-only state kept in this browser: whose phone we are showing, and who has
// access to Grandma's info. Both "phones" run in the same browser, so switching the
// phone on the Profile page shows each side of the same story.
// TODO (after the hackathon): move access into the backend with real logins.
import { useSyncExternalStore } from "react";

const PHONE = "carekaki-phone";
const ACCESS = "carekaki-access";

export const START_ACCESS = {
  requests: [{ id: 1, name: "Daniel Tan", relation: "Grandson", at: "7:52 pm" }],
  people: [{ id: 2, name: "Siti", relation: "Daughter", since: "Oct" }],
};

export const PERMISSIONS = [
  "See medicines and reminders",
  "See visits and clinic documents",
  "Book appointments for you",
  "Get alerts if you feel unwell",
];

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

let cache = { raw: null, value: null };
function snapshot() {
  const phone = localStorage.getItem(PHONE) || "grandma";
  const rawAccess = localStorage.getItem(ACCESS) || "";
  const raw = `${phone}|${rawAccess}`;
  if (raw !== cache.raw) {
    let access = START_ACCESS;
    try {
      access = JSON.parse(rawAccess) || START_ACCESS;
    } catch {
      access = START_ACCESS;
    }
    cache = { raw, value: { phone, access } };
  }
  return cache.value;
}

function subscribe(listener) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useDemo() {
  return useSyncExternalStore(subscribe, snapshot);
}
export const getDemo = snapshot;

export function setPhone(phone) {
  localStorage.setItem(PHONE, phone);
  emit();
}

function saveAccess(access) {
  localStorage.setItem(ACCESS, JSON.stringify(access));
  emit();
}

export const isDaniel = (p) => p.name.startsWith("Daniel");
export const danielAllowed = (access) => access.people.some(isDaniel);
export const danielRequested = (access) => access.requests.some(isDaniel);

export function allowRequest(id) {
  const { access } = snapshot();
  const r = access.requests.find((x) => x.id === id);
  if (!r) return null;
  saveAccess({
    requests: access.requests.filter((x) => x.id !== id),
    people: [...access.people, { id: r.id, name: r.name, relation: r.relation, since: "today" }],
  });
  return r;
}

export function declineRequest(id) {
  const { access } = snapshot();
  saveAccess({ ...access, requests: access.requests.filter((x) => x.id !== id) });
}

export function removePerson(id) {
  const { access } = snapshot();
  saveAccess({ ...access, people: access.people.filter((x) => x.id !== id) });
}

// Daniel asks Grandma for access (from Daniel's phone).
export function requestAccess() {
  const { access } = snapshot();
  if (danielAllowed(access) || danielRequested(access)) return;
  const at = new Date().toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });
  saveAccess({ ...access, requests: [...access.requests, { id: Date.now(), name: "Daniel Tan", relation: "Grandson", at }] });
}

export function resetAccess() {
  saveAccess(START_ACCESS);
}
