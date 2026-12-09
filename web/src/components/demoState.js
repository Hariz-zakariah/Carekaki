// Demo-only state kept in this browser: whose phone we are showing, and who has
// access to Grandma's info. Both "phones" run in the same browser, so switching the
// phone on the Profile page shows each side of the same story.
// Each tab is its own "phone": who is logged in and whose info it shows live in that tab
// (sessionStorage), so Ah Ma, Daniel and the GP screen can be open side by side without
// switching each other. A new tab starts as the last account logged in on this browser.
// Who may look after whom (ACCESS) is shared by every tab.
// TODO (after the hackathon): move access into the backend with real logins.
import { useSyncExternalStore } from "react";

const PHONE = "carekaki-phone";
// This tab's value first; a new tab falls back to the last login on this browser.
const tabPhone = () => sessionStorage.getItem(PHONE) || localStorage.getItem(PHONE);
const ACCESS = "carekaki-access";
const VIEWING = "carekaki-viewing"; // on Daniel's phone: "me" or "senior" (Grandma)

// The two demo accounts. Either one can look after the other: it's symmetric, like HealthHub.
export const ACCOUNTS = {
  grandma: { name: "Siti Aminah", short: "Grandma", nric: "S4012567A", match: /567a$|aminah/, her: true },
  daniel: { name: "Daniel Tan", short: "Daniel", nric: "T0312821C", match: /821c$|daniel/, her: false },
};
export const otherOf = (phone) => (phone === "daniel" ? "grandma" : "daniel");

// One "book" per account = that person's own caregivers:
//   requests: people who asked to look after them (they tap Allow / Decline)
//   invites:  people they invited (waiting for that person to Accept)
//   people:   caregivers who can see their info
//   declined: names they turned down
//   nickname: what this account calls the other demo account
const emptyBook = () => ({ requests: [], invites: [], people: [], declined: [] });
export const START_ACCESS = {
  // Start: nobody is linked. Grandma's daughter Siti is already her caregiver (not a demo login).
  grandma: { ...emptyBook(), people: [{ id: 2, name: "Siti", relation: "Daughter", since: "Oct" }] },
  daniel: emptyBook(),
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

const now = () => new Date().toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });

// My status toward the other person, as their caregiver:
// "allowed" (green) | "pending" I asked, waiting | "invited" they invited me | "rejected" | "none"
function linkIn(book, myName) {
  if (book.people.some((p) => p.name === myName)) return "allowed";
  if (book.requests.some((r) => r.name === myName)) return "pending";
  if ((book.invites || []).some((i) => i.name === myName)) return "invited";
  if ((book.declined || []).includes(myName)) return "rejected";
  return "none";
}

let cache = { raw: null, value: null };
function snapshot() {
  const phone = tabPhone() || "grandma";
  const rawAccess = localStorage.getItem(ACCESS) || "";
  const storedViewing = sessionStorage.getItem(VIEWING) || "me";
  const raw = `${phone}|${storedViewing}|${rawAccess}`;
  if (raw !== cache.raw) {
    let books = START_ACCESS;
    try {
      const parsed = JSON.parse(rawAccess);
      if (parsed?.grandma && parsed?.daniel) books = parsed; // older one-way format: start fresh
    } catch {
      books = START_ACCESS;
    }
    const other = otherOf(phone);
    const access = { ...emptyBook(), ...books[phone] }; // my own caregivers
    const theirs = { ...emptyBook(), ...books[other] }; // the other person's caregivers
    const link = linkIn(theirs, ACCOUNTS[phone].name);
    const allowed = link === "allowed";
    // Like a friend request: until they accept, I can't open their account at all.
    // If they later remove me, I drop straight back to my own info.
    const viewing = allowed ? storedViewing : "me";
    // Whose data the app shows: my own, or theirs once they allowed me and I switched to them.
    const subject = viewing === "senior" && allowed ? other : phone;
    // proxy = I'm looking at someone else's account. Some things stay theirs alone.
    const proxy = subject !== phone;
    const nickname = access.nickname || ACCOUNTS[other].short;
    cache = { raw, value: { phone, other, books, access, theirs, link, allowed, nickname, viewing, subject, proxy } };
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
  sessionStorage.setItem(PHONE, phone);
  localStorage.setItem(PHONE, phone);
  emit();
}

// Logged-in account: "grandma" (Siti Aminah) or "daniel" (Daniel Tan). null = logged out.
export const loggedIn = () => tabPhone();

export function login(phone) {
  sessionStorage.setItem(PHONE, phone);
  localStorage.setItem(PHONE, phone);
  sessionStorage.setItem(VIEWING, "me"); // always start on your own info
  sessionStorage.setItem("carekaki-unlocked", "1");
  emit();
}

export function logout() {
  sessionStorage.removeItem(PHONE);
  localStorage.removeItem(PHONE);
  sessionStorage.removeItem(VIEWING);
  sessionStorage.removeItem("carekaki-unlocked");
  window.location.assign("/"); // fresh start: clears the chat and every page
}

export function setViewing(viewing) {
  sessionStorage.setItem(VIEWING, viewing);
  emit();
}

function saveBooks(books) {
  localStorage.setItem(ACCESS, JSON.stringify(books));
  emit();
}
// Change one account's book.
function update(owner, fn) {
  const { books } = snapshot();
  const book = { ...emptyBook(), ...books[owner] };
  saveBooks({ ...books, [owner]: fn(book) });
}

// ----- On MY caregivers (my own book) -----
export function allowRequest(id) {
  const { phone, access } = snapshot();
  const r = access.requests.find((x) => x.id === id);
  if (!r) return null;
  update(phone, (b) => ({
    ...b,
    requests: b.requests.filter((x) => x.id !== id),
    people: [...b.people, { id: r.id, name: r.name, relation: r.relation, since: "today" }],
  }));
  return r;
}

export function declineRequest(id) {
  const { phone, access } = snapshot();
  const r = access.requests.find((x) => x.id === id);
  update(phone, (b) => ({
    ...b,
    requests: b.requests.filter((x) => x.id !== id),
    declined: r ? [...b.declined.filter((n) => n !== r.name), r.name] : b.declined,
  }));
}

export function removePerson(id) {
  const { phone } = snapshot();
  update(phone, (b) => ({ ...b, people: b.people.filter((x) => x.id !== id) }));
}

// I add the other person as MY caregiver. It only starts once they accept,
// so nobody can just be "added" and walk in.
// relation: what they are to me (e.g. Grandson).
export function inviteCaregiver({ relation } = {}) {
  const { phone, other, access } = snapshot();
  const name = ACCOUNTS[other].name;
  if (access.people.some((p) => p.name === name) || access.invites.some((i) => i.name === name)) return;
  update(phone, (b) => ({
    ...b,
    invites: [...b.invites, { id: Date.now(), name, relation: relation || "Family", at: now() }],
    declined: b.declined.filter((n) => n !== name),
  }));
}

// I cancel my invite to the other person.
export function cancelInvite() {
  const { phone, other } = snapshot();
  update(phone, (b) => ({ ...b, invites: b.invites.filter((i) => i.name !== ACCOUNTS[other].name) }));
}

// ----- On THEIR caregivers (asking to look after the other person) -----
// relation: what I am to them (e.g. Grandson). nickname: what I call them (e.g. Ah Ma).
export function requestAccess({ relation, nickname } = {}) {
  const { phone, other, link } = snapshot();
  if (link === "allowed" || link === "pending" || link === "invited") return;
  const me = ACCOUNTS[phone].name;
  if (nickname) update(phone, (b) => ({ ...b, nickname }));
  update(other, (b) => ({
    ...b,
    requests: [...b.requests, { id: Date.now(), name: me, relation: relation || "Family", at: now() }],
    declined: b.declined.filter((n) => n !== me),
  }));
}

// They invited me to be their caregiver: accept or decline (from my phone).
export function acceptInvite() {
  const { phone, other, theirs } = snapshot();
  const me = ACCOUNTS[phone].name;
  const inv = theirs.invites.find((i) => i.name === me);
  if (!inv) return;
  update(other, (b) => ({
    ...b,
    invites: b.invites.filter((i) => i.name !== me),
    people: [...b.people, { id: inv.id, name: me, relation: inv.relation, since: "today" }],
  }));
}

export function declineInvite() {
  const { phone, other } = snapshot();
  const me = ACCOUNTS[phone].name;
  update(other, (b) => ({ ...b, invites: b.invites.filter((i) => i.name !== me) }));
}

// Older callers: my status toward the other person.
export const accessStatus = () => snapshot().link;

export function resetAccess() {
  saveBooks(START_ACCESS);
}

// Pages only the account owner can use. A caregiver viewing someone else sees them greyed out.
// Payments: their money. CHAS: their NRIC and card details (used for identity scams).
// Family & Carers: only the owner decides who sees their info, so nobody can add themselves (no loophole).
export const OWNER_ONLY = ["/payments", "/chas", "/family"];
export const OWNER_ONLY_WHY = {
  "/payments": "Bills and payment details stay in their own account, so no one else can move their money.",
  "/chas": "The CHAS card shows their NRIC, so it stays in their own account to protect their identity.",
  "/family": "Only the account owner decides who can see their info.",
};
