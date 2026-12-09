// Demo-only state kept in this browser: whose phone we are showing, and who has
// access to Grandma's info. Both "phones" run in the same browser, so switching the
// phone on the Profile page shows each side of the same story.
// TODO (after the hackathon): move access into the backend with real logins.
import { useSyncExternalStore } from "react";

const PHONE = "carekaki-phone";
const ACCESS = "carekaki-access";
const VIEWING = "carekaki-viewing"; // on Daniel's phone: "me" or "senior" (Grandma)

// Start: Daniel has never asked, so he can't see Grandma at all until he sends a request.
export const START_ACCESS = {
  requests: [],
  people: [{ id: 2, name: "Siti", relation: "Daughter", since: "Oct" }],
};

// What a family member can do once allowed: everyday care, nothing involving money or identity.
export const PERMISSIONS = [
  "See medicines and reminders",
  "See health records and AI summary",
  "Book or change appointments for you",
  "Order medicine refills",
  "Get alerts if you feel unwell",
];

// What stays in her own hands, even after she allows someone. These are what scammers go after.
export const NOT_ALLOWED = [
  "Pay bills or see payment details",
  "See your CHAS card or NRIC",
  "Add or remove family members",
  "Change your phone, email or Telegram",
];

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

let cache = { raw: null, value: null };
function snapshot() {
  const phone = localStorage.getItem(PHONE) || "grandma";
  const rawAccess = localStorage.getItem(ACCESS) || "";
  const storedViewing = localStorage.getItem(VIEWING) || "me";
  const raw = `${phone}|${storedViewing}|${rawAccess}`;
  if (raw !== cache.raw) {
    let access = START_ACCESS;
    try {
      access = JSON.parse(rawAccess) || START_ACCESS;
    } catch {
      access = START_ACCESS;
    }
    const allowed = access.people.some((p) => p.name.startsWith("Daniel"));
    // Like a friend request: until Grandma accepts, Daniel can't open her account at all.
    // If she later removes him, he drops straight back to his own info.
    const viewing = allowed ? storedViewing : "me";
    // Whose data the app shows: Grandma's phone -> Grandma. Daniel's phone -> his own,
    // or Grandma's once she has allowed him and he switched to her.
    const subject = phone === "grandma" || (viewing === "senior" && allowed) ? "grandma" : "daniel";
    // proxy = Daniel is looking at Grandma's account from his phone. Some things stay hers alone.
    const proxy = phone === "daniel" && subject === "grandma";
    cache = { raw, value: { phone, access, viewing, subject, proxy } };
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

// Logged-in account: "grandma" (Siti Aminah) or "daniel" (Daniel Tan). null = logged out.
export const loggedIn = () => localStorage.getItem(PHONE);

export function login(phone) {
  localStorage.setItem(PHONE, phone);
  localStorage.setItem(VIEWING, "me"); // always start on your own info
  sessionStorage.setItem("carekaki-unlocked", "1");
  emit();
}

export function logout() {
  localStorage.removeItem(PHONE);
  localStorage.removeItem(VIEWING);
  sessionStorage.removeItem("carekaki-unlocked");
  window.location.assign("/"); // fresh start: clears the chat and every page
}

export function setViewing(viewing) {
  localStorage.setItem(VIEWING, viewing);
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
  const r = access.requests.find((x) => x.id === id);
  saveAccess({
    ...access,
    requests: access.requests.filter((x) => x.id !== id),
    declined: r ? [...(access.declined || []).filter((n) => n !== r.name), r.name] : access.declined || [],
  });
}

// Daniel's access to Grandma's info: "allowed" (green) | "pending" (yellow) | "rejected" | "none" (red).
export function accessStatus(access) {
  if (danielAllowed(access)) return "allowed";
  if (danielRequested(access)) return "pending";
  if ((access.declined || []).some((n) => n.startsWith("Daniel"))) return "rejected";
  return "none";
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
  saveAccess({
    ...access,
    requests: [...access.requests, { id: Date.now(), name: "Daniel Tan", relation: "Grandson", at }],
    declined: (access.declined || []).filter((n) => !n.startsWith("Daniel")),
  });
}

export function resetAccess() {
  saveAccess(START_ACCESS);
}

// Pages only the account owner can use. A caregiver viewing Grandma sees them greyed out.
// Payments: her money. CHAS: her NRIC and card details (used for identity scams).
// Family access: only she decides who sees her info, so nobody can add themselves (no loophole).
export const OWNER_ONLY = ["/payments", "/chas", "/family"];
export const OWNER_ONLY_WHY = {
  "/payments": "Bills and payment details stay in her own account, so no one else can move her money.",
  "/chas": "Her CHAS card shows her NRIC, so it stays in her own account to protect her identity.",
  "/family": "Only Grandma decides who can see her info.",
};
