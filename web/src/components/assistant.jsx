// "Ask Carekaki": chat + voice assistant that can also operate the app.
//
// 1. What the person says or types goes to the backend (/assistant/parse). Gemini reads the
//    request (any language or phrasing); if Gemini is down the backend uses fixed rules, and if
//    the backend is down we use a tiny keyword list here.
// 2. Missing details are asked for one at a time (clinic, then day and time).
// 3. Bookings are checked first (/appointments/check). Taken → say why and suggest free times.
//    Free → read it back and ask "Shall I book it?".
// 4. Then the app moves through the screens itself, highlighting what it presses.
//    Anything that changes data (book, approve medicine times, allow access) needs a "yes" first.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, fmtDay, fmtTime } from "../api.js";
import { Icon } from "./icons.jsx";
import { buildPoints } from "./summary.js";
import { PERMISSIONS, declineRequest, getDemo } from "./demoState.js";
import { LogoMark } from "./Logo.jsx";

const AssistantCtx = createContext(null);
export const useAssistant = () => useContext(AssistantCtx);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CLINIC_OPTIONS = ["Bedok Polyclinic", "Tampines Polyclinic", "Changi General Hospital"];
const HELP_OPTIONS = ["Book a doctor", "Pay my bills", "Refill my medicine", "My cholesterol"];

const PLACES = [
  { name: "Bedok Polyclinic", keywords: ["bedok"] },
  { name: "Tampines Polyclinic", keywords: ["tampines"] },
  { name: "Changi General Hospital", keywords: ["changi", "cgh"] },
];

function findPlaces(input) {
  const words = input.toLowerCase().split(/[^a-z]+/);
  return PLACES.filter((p) => p.keywords.some((k) => words.includes(k)));
}

// Last-resort understanding if the backend cannot be reached at all.
function localParse(text) {
  const t = text.toLowerCase();
  const intents = [
    ["confirm_meds", /(confirm|approve).*(medicine|ubat|times)/],
    ["reschedule", /reschedul|move (my )?appointment/],
    ["cancel_appt", /cancel (my )?appointment/],
    ["queue", /queue/],
    ["pay", /\bpay\b|bill|bayar/],
    ["refill", /refill|deliver|habis/],
    ["labs", /cholesterol|hba1c|sugar|lab|kidney|pressure/],
    ["chas", /chas|healthier sg/],
    ["book", /book|doctor|appointment|clinic|doktor|temujanji|klinik/],
    ["medicine", /medicine|pill|ubat/],
    ["family", /family|access|keluarga|allow/],
    ["schemes", /scheme|subsid|bantuan/],
    ["summary", /summary|record|rekod|health/],
    ["chat", /message|chat|mesej/],
  ];
  const hit = intents.find(([, re]) => re.test(t));
  const answer = /^\s*(yes|ok|okay|sure|ya|boleh|allow|approve)/.test(t) ? "yes" : /^\s*(no|cancel|tak|tidak|not now|decline)/.test(t) ? "no" : "";
  return { intent: hit ? hit[0] : "unknown", clinic: "", date: "", time: "", answer, source: "offline" };
}

const slotLabel = (date, time) => {
  const d = new Date(`${date}T${time}`);
  return `${d.toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short" })}, ${fmtTime(d)}`;
};

// "the nearest one" / "my usual clinic" in English, Malay or Chinese.
function preferFrom(text) {
  const t = text.toLowerCase();
  if (/nearest|nearby|closest|near me|dekat|terdekat|最近|附近|近/.test(t)) return "nearest";
  if (/usual|same|always|normal|regular|biasa|selalu|sama|平时|常去|老地方/.test(t)) return "usual";
  return "";
}

// Phone location if the person allows it (needs https or localhost); otherwise null = use home.
let cachedLocation;
function getLocation() {
  if (cachedLocation !== undefined) return Promise.resolve(cachedLocation);
  const ask = new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { timeout: 4000, maximumAge: 600000 }
    );
  });
  // Never wait more than 4 seconds, even if the "Allow location?" pop-up is ignored.
  const giveUp = new Promise((resolve) => setTimeout(() => resolve(null), 4000));
  return Promise.race([ask, giveUp]).then((loc) => (cachedLocation = loc));
}

async function suggestClinics(prefer = "") {
  const loc = await getLocation();
  const q = new URLSearchParams(prefer ? { prefer } : {});
  if (loc) {
    q.set("lat", loc.lat);
    q.set("lng", loc.lng);
  }
  return api(`/clinics/suggest?${q}`);
}

async function highlight(selector) {
  for (let i = 0; i < 25; i += 1) {
    const el = document.querySelector(selector);
    if (el) {
      clearHighlight();
      el.classList.add("ai-highlight");
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      return el;
    }
    await wait(150);
  }
  return null;
}
const clearHighlight = () => document.querySelectorAll(".ai-highlight").forEach((e) => e.classList.remove("ai-highlight"));

export function AssistantProvider({ children }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en-SG"); // language the mic listens for
  const [sound, setSound] = useState(true); // read replies aloud
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([
    { from: "ai", text: "Hi! What do you need? Type, or tap the mic and speak.", options: HELP_OPTIONS },
  ]);
  const [pending, setPending] = useState(null); // what we are waiting for an answer about
  const [task, setTask] = useState(null); // step list shown in the chat
  const [guide, setGuide] = useState(null); // banner + bubble while the app is being operated
  const [toast, setToast] = useState(""); // short note after an action finishes
  const stopped = useRef(false);

  const speak = useCallback(
    (text) => {
      if (!sound || !window.speechSynthesis) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-SG";
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    },
    [sound]
  );

  const say = useCallback(
    (text, options, picker) => {
      setMessages((m) => [...m, { from: "ai", text, options, picker }]);
      speak(text);
    },
    [speak]
  );

  // Pages call this when the action they were guided to is done.
  const finish = useCallback(
    (text) => {
      clearHighlight();
      setGuide(null);
      setPending(null);
      setTask((t) => (t ? { ...t, current: t.steps.length } : t));
      if (text) {
        say(text);
        setToast(text);
        setTimeout(() => setToast(""), 5000);
      }
    },
    [say]
  );

  const stop = () => {
    stopped.current = true;
    finish("Okay, I stopped. Nothing else was changed.");
  };

  // Move through the app. Steps: { label, go?, target?, click?, pause?, waitForUser? }
  const runGuide = async (title, steps) => {
    stopped.current = false;
    setOpen(false);
    setTask({ title, steps: steps.map((s) => s.label), current: 0 });
    for (let i = 0; i < steps.length; i += 1) {
      if (stopped.current) return;
      const s = steps[i];
      setTask((t) => ({ ...t, current: i }));
      setGuide({ title, step: i + 1, total: steps.length, say: s.label });
      if (s.go) navigate(s.go);
      await wait(s.go ? 700 : 300);
      const el = s.target ? await highlight(s.target) : null;
      if (s.click && el) {
        await wait(900);
        if (stopped.current) return;
        el.click();
      }
      if (s.waitForUser) return; // the page (or the person's answer) finishes it
      await wait(s.pause ?? 1400);
    }
    if (!stopped.current) finish();
  };

  // Press a highlighted button for the person, after they said yes.
  const press = async (selector, label) => {
    setGuide((g) => (g ? { ...g, say: label } : g));
    const el = await highlight(selector);
    await wait(800);
    if (el) el.click();
    else finish("Sorry, I couldn't find that button. Please tap it yourself.");
  };

  // ---------------------------------------------------------------- booking
  const continueBooking = async (d) => {
    if (!d.clinic) {
      let res = null;
      try {
        res = await suggestClinics(d.prefer || "");
      } catch {
        /* backend offline: fixed list */
      }
      if (res && d.prefer) {
        // They already said "nearest" or "my usual one": pick it and carry on.
        d.clinic = res.suggestions[0].name;
        say(`${d.clinic}: ${res.suggestions[0].why}.`);
        return continueBooking({ ...d, prefer: "" });
      }
      setPending({ flow: "book", need: "clinic", data: d });
      if (!res) {
        say("Okay, I'll book a doctor's visit. Which clinic or hospital?", CLINIC_OPTIONS);
        return;
      }
      const [top, ...others] = res.suggestions;
      say(
        `Okay, I'll book a doctor's visit. I suggest ${top.name}: ${top.why}. ` +
          `Or ${others.map((o) => `${o.name} (${o.why})`).join(", or ")}. Which one?`,
        res.suggestions.map((x) => x.name)
      );
      return;
    }

    const matches = findPlaces(d.clinic);
    if (matches.length !== 1) {
      const tries = (d.tries || 0) + 1;
      setPending({ flow: "book", need: "clinic", data: { ...d, clinic: "", tries } });
      if (matches.length > 1) {
        say("Which one do you mean?", matches.map((m) => m.name));
      } else {
        say(
          `Sorry, I couldn't find "${d.clinic}". Please choose one below.`,
          tries < 2 ? CLINIC_OPTIONS : [...CLINIC_OPTIONS, "Cancel"]
        );
      }
      return;
    }
    d = { ...d, clinic: matches[0].name };

    if (!d.date || !d.time) {
      setPending({ flow: "book", need: "when", data: d });
      if (!d.date) {
        say(`Which date would you like to go to ${d.clinic}?`, undefined, "date");
      } else {
        const day = new Date(d.date).toLocaleDateString("en-SG", { weekday: "long", day: "numeric", month: "short" });
        say(`What time on ${day}?`, undefined, "time");
      }
      return;
    }
    let check = { available: true, suggestions: [] };
    try {
      check = await api("/appointments/check", { method: "POST", body: { location: d.clinic, starts_at: `${d.date}T${d.time}` } });
    } catch {
      /* backend offline: skip the check */
    }
    if (check.available) {
      setPending({ flow: "book", need: "confirm", data: d });
      say(`${d.clinic}, ${slotLabel(d.date, d.time)} is free. Shall I book it?`, ["Yes, book it", "No"]);
      return;
    }
    const suggestions = check.suggestions.map((iso) => ({ iso, label: slotLabel(iso.slice(0, 10), iso.slice(11, 16)) }));
    setPending({ flow: "book", need: "when", data: { ...d, date: "", time: "" }, suggestions });
    say(
      `${check.reason} The nearest free times at ${d.clinic} are below. Which one would you like?`,
      suggestions.map((s) => s.label)
    );
  };

  const doBooking = (d) => {
    setPending(null);
    say("Booking it now. Watch the screen.");
    const q = new URLSearchParams({ ai: "1", title: "Doctor visit", where: d.clinic, when: `${d.date}T${d.time}` });
    runGuide("Book a visit", [
      { label: "Opening the calendar", go: `/calendar?${q}` },
      { label: "Filling in the clinic and time", target: '[data-ai="add-appointment"]', pause: 1800 },
      { label: "Pressing Add", target: '[data-ai="add-button"]', click: true, waitForUser: true },
    ]);
  };

  // ---------------------------------------------------------------- other actions
  const startMedsConfirm = async () => {
    try {
      const today = await api("/today");
      const draft = today.drafts_to_review[0];
      if (!draft) {
        say("There are no new medicine times waiting. Your reminders are up to date.");
        return;
      }
      const doc = await api(`/documents/${draft.id}`);
      const meds = doc.draft.medicines || [];
      const keep = meds.filter((m) => m.change_type !== "STOPPED");
      const stop = meds.filter((m) => m.change_type === "STOPPED");
      const lines = keep.map((m) => `${m.name} ${m.strength || ""} at ${(m.times || []).join(" and ") || "no time yet"}`);
      setPending({ flow: "meds", need: "confirm" });
      runGuide("Confirm medicine times", [
        { label: "Opening the new prescription", go: `/records/${draft.id}` },
        { label: "Waiting for your OK", target: '[data-ai="confirm-doc"]', waitForUser: true },
      ]);
      say(
        `The new ${draft.doc_type} sets these times: ${lines.join("; ")}.${stop.length ? ` Stop taking ${stop.map((m) => m.name).join(", ")}.` : ""} Shall I approve them?`,
        ["Yes, approve", "Not now"]
      );
    } catch {
      say("Sorry, I couldn't open the medicine times. Is the backend running?");
    }
  };

  const startFamily = () => {
    const { access, link, nickname, proxy } = getDemo();
    if (proxy) return say(`Only ${nickname} can choose who sees their info. Tap Done at the top to go back to your own info.`);
    if (link === "invited") {
      say(`${nickname} invited you to be their caregiver. You can accept it on this page.`);
      runGuide("Family & Carers", [{ label: "Opening Family & Carers", go: "/family", pause: 1500 }]);
      return;
    }
    const r = access.requests[0];
    if (!r) {
      say(`${access.people.map((p) => p.name).join(" and ") || "Nobody"} can see your info. Tap Add caregivers on this page to add someone, or Add new to look after someone.`);
      runGuide("Family & Carers", [{ label: "Opening Family & Carers", go: "/family", pause: 1500 }]);
      return;
    }
    setPending({ flow: "family", need: "confirm", id: r.id, name: r.name });
    runGuide("Family & Carers", [
      { label: "Opening Family & Carers", go: "/family" },
      { label: `${r.name}'s request`, target: '[data-ai="access-request"]', waitForUser: true },
    ]);
    say(`${r.name}, your ${r.relation.toLowerCase()}, wants to: ${PERMISSIONS.join(", ").toLowerCase()}. Allow?`, ["Allow", "Decline"]);
  };

  // ---------------------------------------------------------------- HealthHub-style actions
  // A simple yes/no question: pending.onYes runs on "yes", pending.alt on a matching other answer.
  const askYesNo = (question, options, onYes, noText, alt) => {
    setPending({ flow: "confirm", onYes, noText, alt });
    say(question, options);
  };

  const startPay = async () => {
    if (getDemo().proxy) return say(`Bills can only be paid from ${getDemo().nickname}'s own account. Tap Done at the top to go back and pay your own.`);
    const res = await api("/bills");
    const due = res.bills.filter((b) => b.status === "due");
    if (!due.length) return say("There are no bills to pay. Everything is paid.");
    runGuide("Pay bills", [
      { label: "Opening Payments", go: "/payments" },
      { label: "Waiting for your OK", target: `[data-ai="pay-${due[0].id}"]`, waitForUser: true },
    ]);
    const list = due.map((b) => `$${b.amount.toFixed(2)} to ${b.institution}`).join(", and ");
    askYesNo(
      `You have ${due.length} ${due.length === 1 ? "bill" : "bills"}: ${list}. That's $${res.total_due.toFixed(2)} in total. Shall I pay with PayNow?`,
      ["Yes, pay with PayNow", "Not now"],
      async () => {
        setGuide((g) => (g ? { ...g, say: "Paying" } : g));
        for (const b of due) await api(`/bills/${b.id}/pay`, { method: "POST", body: { method: "PayNow" } });
        finish(`Paid $${res.total_due.toFixed(2)} with PayNow. The receipts are on this page.`);
      },
      "Okay, I didn't pay anything."
    );
  };

  const startRefill = async () => {
    const res = await api("/refills");
    const low = res.medicines.filter((m) => m.can_refill);
    if (!low.length) return say("All the medicines have more than two weeks left. No refill needed yet.");
    const names = low.map((m) => m.name);
    const send = async (method) => {
      setGuide((g) => (g ? { ...g, say: "Sending the request" } : g));
      const req = await api("/refills", {
        method: "POST",
        body: { medicines: names, method, address: "Blk 123 Bedok North Ave 3, #05-67, S460123", leave_at_door: true },
      });
      finish(
        method === "delivery"
          ? `Done. ${names.join(", ")} will be delivered by ${fmtDay(req.ready_by)}. They can leave it at the door.`
          : `Done. ${names.join(", ")} will be ready at ${req.pickup_at} on ${fmtDay(req.ready_by)}.`
      );
    };
    runGuide("Medicine refill", [
      { label: "Opening Refill", go: "/refill" },
      { label: "Waiting for your OK", target: '[data-ai="send-refill"]', waitForUser: true },
    ]);
    askYesNo(
      `These are running low: ${low.map((m) => `${m.name} (${m.days_left} days left)`).join(", ")}. Shall I get them delivered to your home?`,
      ["Yes, deliver", "Pharmacy pickup", "Not now"],
      () => send("delivery"),
      "Okay, no refill for now.",
      { match: /pick ?up|pharmacy|ambil/i, run: () => send("pickup") }
    );
  };

  const startQueue = async () => {
    const list = await api("/appointments/upcoming");
    const a = list.find((x) => x.can_register);
    if (!a) {
      return say(
        list[0]
          ? `Queue registration opens 2 days before. Your next appointment is ${list[0].title} on ${fmtDay(list[0].starts_at)}.`
          : "There are no upcoming appointments."
      );
    }
    const q = a.queue || (await api(`/appointments/${a.id}/register`, { method: "POST" }));
    say(`Your queue number for ${a.title} is ${q.queue_no}. ${q.people_ahead} people are ahead. Please go to the ${q.report_to}, then ${q.room}.`);
    runGuide("Queue number", [
      { label: "Opening Appointments", go: "/appointments" },
      { label: "Your queue number", target: `[data-ai="queue-${a.id}"]`, pause: 4000 },
    ]);
  };

  const continueMove = async (appt, d) => {
    if (!d.date || !d.time) {
      setPending({ flow: "move", need: "when", appt, data: d });
      return say(`When should I move ${appt.title} to? It's now on ${fmtDay(appt.starts_at)}, ${fmtTime(appt.starts_at)}.`, ["Tomorrow 10am", "Friday 2pm", "Next Monday 9am"]);
    }
    const check = await api("/appointments/check", {
      method: "POST",
      body: { location: appt.location || "The clinic", starts_at: `${d.date}T${d.time}`, ignore_id: appt.id },
    });
    if (check.available) {
      setPending({ flow: "move", need: "confirm", appt, data: d });
      return say(`${slotLabel(d.date, d.time)} is free. Move ${appt.title} there?`, ["Yes, move it", "No"]);
    }
    const suggestions = check.suggestions.map((iso) => ({ iso, label: slotLabel(iso.slice(0, 10), iso.slice(11, 16)) }));
    setPending({ flow: "move", need: "when", appt, data: { date: "", time: "" }, suggestions });
    say(`${check.reason} The nearest free times are below. Which one?`, suggestions.map((x) => x.label));
  };

  const startMove = async (p) => {
    const list = await api("/appointments/upcoming");
    if (!list.length) return say("There are no upcoming appointments to move.");
    runGuide("Reschedule", [{ label: "Opening Appointments", go: "/appointments", waitForUser: true }]);
    return continueMove(list[0], { date: p.date, time: p.time });
  };

  const startCancel = async () => {
    const list = await api("/appointments/upcoming");
    if (!list.length) return say("There are no upcoming appointments.");
    const a = list[0];
    runGuide("Cancel appointment", [{ label: "Opening Appointments", go: "/appointments", waitForUser: true }]);
    askYesNo(
      `Cancel ${a.title} on ${fmtDay(a.starts_at)}, ${fmtTime(a.starts_at)}?`,
      ["Yes, cancel it", "No, keep it"],
      async () => {
        await api(`/appointments/${a.id}`, { method: "DELETE" });
        finish(`Cancelled ${a.title}. Would you like to book another time? Just ask me.`);
      },
      "Okay, I kept the appointment."
    );
  };

  const startLabs = async (text) => {
    const rec = await api("/health-records");
    const t = text.toLowerCase();
    const pick = /cholesterol|kolesterol|ldl/.test(t) ? "LDL" : /hba1c|sugar|gula|diabet/.test(t) ? "HbA1c" : /kidney|egfr|buah pinggang/.test(t) ? "Kidney" : /pressure|tekanan/.test(t) ? "Blood" : null;
    const labs = pick ? rec.labs.filter((l) => l.test.startsWith(pick)) : rec.labs;
    const lines = labs.map((l) => {
      const last = l.results[l.results.length - 1];
      return `${l.test}: ${last.value} ${l.unit} on ${fmtDay(last.date)}, target ${l.target}, was ${l.results[0].value} a year ago`;
    });
    say(`${lines.join(". ")}. Please ask the doctor what these mean for you.`);
    const target = pick ? `[data-ai="lab-${labs[0].test.split(" ")[0].toLowerCase()}"], [data-ai="labs"]` : '[data-ai="labs"]';
    runGuide("Lab results", [
      { label: "Opening Lab results", go: "/health-records?tab=labs" },
      { label: pick ? labs[0].test : "Your results", target, pause: 4000 },
    ]);
  };

  const startChas = async () => {
    if (getDemo().proxy) return say(`${getDemo().nickname}'s CHAS card shows their NRIC, so only they can open it in their own account. Tap Done at the top to go back to your own.`);
    const c = await api("/chas");
    say(
      `This sample profile has a ${c.card} card, valid until ${fmtDay(c.valid_until)}, and ${c.pioneer_or_merdeka} benefits. ` +
        (c.healthier_sg.enrolled ? `Healthier SG: enrolled with ${c.healthier_sg.clinic}.` : "Not enrolled in Healthier SG yet.")
    );
    runGuide("CHAS", [{ label: "Opening CHAS", go: "/chas", pause: 3000 }]);
  };

  const startIntent = async (intent, text = "", p = {}) => {
    if (intent === "book") return continueBooking({});
    try {
      if (intent === "pay") return await startPay();
      if (intent === "refill") return await startRefill();
      if (intent === "queue") return await startQueue();
      if (intent === "reschedule") return await startMove(p);
      if (intent === "cancel_appt") return await startCancel();
      if (intent === "labs") return await startLabs(text);
      if (intent === "chas") return await startChas();
    } catch {
      return finish("Sorry, I couldn't reach the health records just now. Is the backend running?");
    }
    if (intent === "confirm_meds") return startMedsConfirm();
    if (intent === "family") return startFamily();
    if (intent === "medicine") {
      let line = "Here are today's medicines.";
      try {
        const today = await api("/today");
        const next = today.reminders.find((r) => r.status === "scheduled" || r.status === "sent");
        if (next) line = `The next medicine is ${next.medication} ${next.strength} at ${fmtTime(next.scheduled_at)}.`;
      } catch {
        /* still open the page */
      }
      say(line);
      return runGuide("Medicines", [
        { label: "Opening Medicines", go: "/medicines" },
        { label: "This is the next one", target: '[data-ai="next-medicine"]', pause: 3000 },
      ]);
    }
    if (intent === "summary") {
      try {
        const [health, today] = await Promise.all([api("/health-summary"), api("/today")]);
        say(buildPoints(health, today.next_appointment).join(" "));
      } catch {
        say("Opening the health summary.");
      }
      return runGuide("Health summary", [
        { label: "Opening Health summary", go: "/health" },
        { label: "The key points", target: '[data-ai="summary"]', pause: 4000 },
      ]);
    }
    if (intent === "schemes") {
      try {
        const res = await api("/schemes/check", { method: "POST", body: {} });
        const yes = res.results.filter((r) => r.may_qualify).map((r) => r.name);
        say(
          yes.length
            ? `You may qualify for ${yes.length} support ${yes.length === 1 ? "scheme" : "schemes"}: ${yes.join(", ")}. Only the agency can decide. The details are on this page.`
            : "Based on the details we have, no schemes match yet. The page shows what is missing."
        );
      } catch {
        say("Opening support schemes.");
      }
      return runGuide("Support schemes", [{ label: "Opening Schemes", go: "/schemes", pause: 2500 }]);
    }
    if (intent === "chat") {
      say("Opening Messages.");
      return runGuide("Messages", [{ label: "Opening Messages", go: "/messages", pause: 1500 }]);
    }
    say(
      "Sorry, I can't do that yet. I can book, move or cancel appointments, get a queue number, pay bills, refill medicines, read lab results, confirm medicine times, read your health summary, check CHAS and schemes, or manage family and carers.",
      HELP_OPTIONS
    );
  };

  // ---------------------------------------------------------------- every message comes here
  const handle = async (text, opts = {}) => {
    try {
      await handleInner(text, opts);
    } catch (e) {
      console.error("Ask Carekaki:", e);
      setBusy(false);
      clearHighlight();
      setGuide(null);
      setPending(null);
      say(`Sorry, something went wrong: ${e.message || e}. Please try again.`, HELP_OPTIONS);
    }
  };

  const handleInner = async (text, { voice = false } = {}) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setMessages((m) => [...m, { from: "me", text: clean, voice }]);
    setBusy(true);
    let p;
    try {
      p = await api("/assistant/parse", { method: "POST", body: { text: clean, expecting: pending?.need || "" } });
    } catch {
      p = localParse(clean);
    }
    setBusy(false);

    if (pending?.flow === "book" && /^(cancel|batal)[.!]?$/i.test(clean)) {
      askYesNo(
        "Okay, I stopped the booking. Would you like to start again?",
        ["Yes, book again", "No"],
        () => continueBooking({}),
        "Okay, no booking for now."
      );
      return;
    }

    const switching = !["book", "unknown", ""].includes(p.intent) && !p.answer && !p.clinic && !p.date && !p.time;
    if (pending && switching) {
      // they asked for something else instead
      setPending(null);
      clearHighlight();
      setGuide(null);
    }
    if (pending?.flow === "book" && !switching) {
      if (p.answer === "no" && pending.need === "confirm") {
        askYesNo(
          "Okay, I won't book it. Would you like to start again?",
          ["Yes, book again", "No"],
          () => continueBooking({}),
          "Okay, no booking for now."
        );
        return;
      }
      const d = { ...pending.data };
      const picked = pending.suggestions?.find((s) => s.label.toLowerCase() === clean.toLowerCase());
      if (picked) {
        d.date = picked.iso.slice(0, 10);
        d.time = picked.iso.slice(11, 16);
      }
      const prefer = pending.need === "clinic" ? preferFrom(clean) : "";
      if (p.clinic) d.clinic = p.clinic;
      else if (prefer) d.prefer = prefer; // "the nearest one" / "my usual clinic"
      else if (pending.need === "clinic" && !p.date && !p.time && !p.answer) d.clinic = clean; // a clinic we don't list
      if (p.date) d.date = p.date;
      if (p.time) d.time = p.time;
      if (pending.need === "confirm" && p.answer === "yes" && !picked && !p.date && !p.time) return doBooking(d);
      return continueBooking(d);
    }
    if (pending?.flow === "confirm" && !switching) {
      if (pending.alt?.match.test(clean)) return pending.alt.run();
      if (p.answer === "yes") return pending.onYes();
      if (p.answer === "no") return finish(pending.noText);
    }
    if (pending?.flow === "move" && !switching) {
      if (p.answer === "no") return finish("Okay, I kept it as it is.");
      const d = { ...pending.data };
      const picked = pending.suggestions?.find((x) => x.label.toLowerCase() === clean.toLowerCase());
      if (picked) {
        d.date = picked.iso.slice(0, 10);
        d.time = picked.iso.slice(11, 16);
      }
      if (p.date) d.date = p.date;
      if (p.time) d.time = p.time;
      if (pending.need === "confirm" && p.answer === "yes" && !picked && !p.date && !p.time) {
        const res = await api(`/appointments/${pending.appt.id}`, { method: "PATCH", body: { starts_at: `${d.date}T${d.time}` } });
        if (res.ok) return finish(`Moved ${pending.appt.title} to ${slotLabel(d.date, d.time)}.`);
        return continueMove(pending.appt, d);
      }
      return continueMove(pending.appt, d);
    }
    if (pending?.flow === "meds" && !switching) {
      if (p.answer === "yes") return press('[data-ai="confirm-doc"]', "Approving the times");
      if (p.answer === "no") return finish("Okay, I've left them for later. They won't start until someone approves them.");
    }
    if (pending?.flow === "family" && !switching) {
      if (p.answer === "yes" || /^allow/i.test(clean)) return press('[data-ai="allow-request"]', "Pressing Allow");
      if (p.answer === "no" || /^decline/i.test(clean)) {
        declineRequest(pending.id);
        return finish(`Okay, I declined ${pending.name}'s request.`);
      }
    }
    if (p.intent === "book")
      return continueBooking({ clinic: p.clinic, date: p.date, time: p.time, prefer: p.clinic ? "" : preferFrom(clean) });
    return startIntent(p.intent, clean, p);
  };

  const pickDate = (date) => {
    if (pending?.flow !== "book") return;
    const label = new Date(`${date}T00:00`).toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short" });
    setMessages((m) => [...m, { from: "me", text: label }]);
    continueBooking({ ...pending.data, date });
  };

  const pickTime = (time) => {
    if (pending?.flow !== "book") return;
    const label = new Date(`2000-01-01T${time}`).toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });
    setMessages((m) => [...m, { from: "me", text: label }]);
    continueBooking({ ...pending.data, time });
  };

  const value = { open, setOpen, messages, handle, busy, task, guide, stop, finish, lang, setLang, sound, setSound, pickDate, pickTime };  return (
    <AssistantCtx.Provider value={value}>
      {guide && <GuideBanner />}
      {children}
      {guide && !open && <GuideBubble />}
      {toast && !guide && !open && (
        <div role="status" className="fixed inset-x-4 bottom-40 z-40 mx-auto max-w-md rounded-2xl bg-ink px-4 py-3 text-[15px] font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
      <AssistantButton />
      {open && <AssistantSheet />}
    </AssistantCtx.Provider>
  );
}

// ---------------------------------------------------------------- pieces of UI
function GuideBanner() {
  const { guide, stop } = useAssistant();
  return (
    <div className="fixed inset-x-0 top-0 z-40 mx-auto max-w-xl">
      <div className="flex items-center gap-3 bg-ink px-4 py-3 text-white">
        <span className="h-2.5 w-2.5 flex-none rounded-full bg-emerald-300 shadow-[0_0_0_4px_rgba(127,224,181,0.25)]" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Carekaki is helping you</p>
          <p className="truncate text-xs opacity-85">
            {guide.title} · step {guide.step} of {guide.total}: {guide.say}
          </p>
        </div>
        <button onClick={stop} className="min-h-10 rounded-full border border-white/50 px-4 text-sm font-bold">
          Stop
        </button>
      </div>
      <div className="h-1 bg-line">
        <div className="h-1 bg-brand transition-all" style={{ width: `${(guide.step / guide.total) * 100}%` }} />
      </div>
    </div>
  );
}

// While the app is being operated: the latest thing Carekaki said, with answer buttons and the mic.
function GuideBubble() {
  const { messages, handle, busy, setOpen, lang } = useAssistant();
  const [voiceError, setVoiceError] = useState("");
  const speech = useSpeech((t) => handle(t, { voice: true }), lang, setVoiceError);
  const last = [...messages].reverse().find((m) => m.from === "ai");
  if (!last) return null;
  return (
    <section className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-[34rem] space-y-3 rounded-3xl bg-white p-4 shadow-[0_-2px_24px_rgba(23,48,45,0.18)]">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand text-white">
          <Icon name="mic" size={20} />
        </span>
        <p className="text-[16px] font-bold leading-snug">{busy ? "…" : last.text}</p>
      </div>
      {last.options && (
        <div className="flex flex-wrap gap-2">
          {last.options.map((o, i) => (
            <button
              key={o}
              onClick={() => handle(o)}
              className={`min-h-12 rounded-full px-4 text-[15px] font-bold ${i === 0 ? "bg-ink text-white" : "border-[1.5px] border-line"}`}
            >
              {o}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-3 text-sm font-bold text-brand">
        <button
          onClick={() => (speech.listening ? speech.stop() : speech.start())}
          className={`flex h-11 items-center gap-2 rounded-full px-4 text-white ${speech.listening ? "animate-pulse bg-rose-600" : "bg-brand"}`}
        >
          <Icon name="mic" size={18} /> {speech.listening ? "Listening…" : "Answer by voice"}
        </button>
        <button onClick={() => setOpen(true)} className="underline">
          Open chat
        </button>
      </div>
      {voiceError && <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-800">{voiceError}</p>}
    </section>
  );
}

function AssistantButton() {
  const { open, setOpen, guide } = useAssistant();
  if (open || guide) return null;
  return (
    <button
      onClick={() => setOpen(true)}
      className="bg-night fixed bottom-24 right-4 z-30 flex h-14 items-center gap-2.5 rounded-full py-2 pl-2 pr-5 text-[15px] font-extrabold text-white shadow-[0_8px_22px_rgba(16,37,35,0.35)] sm:right-[calc(50%-17rem)]"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand ring-2 ring-gold">
        <LogoMark size={30} onDark />
      </span>
      Ask Carekaki
    </button>
  );
}

function useSpeech(onText, lang, onError) {
  const [listening, setListening] = useState(false);
  const rec = useRef(null);
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const start = () => {
    onError("");
    if (!SR) {
      onError("Voice isn't available in this browser. Please type instead.");
      return;
    }
    const r = new SR();
    r.lang = lang;
    r.interimResults = false;
    r.onresult = (e) => onText(e.results[0][0].transcript);
    r.onerror = (e) =>
      onError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "I need permission to use the microphone. On a phone this needs a secure (https) link. Please type for now."
          : "Sorry, I didn't catch that. Please try again."
      );
    r.onend = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };
  const stopListening = () => rec.current?.stop();
  useEffect(() => () => rec.current?.abort(), []);
  return { listening, start, stop: stopListening };
}

function AssistantSheet() {
  const { setOpen, messages, handle, busy, task, lang, setLang, sound, setSound, pickDate, pickTime } = useAssistant();
  const [text, setText] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const bottom = useRef(null);
  const speech = useSpeech((t) => handle(t, { voice: true }), lang, setVoiceError);
  // Braces matter: newer Chrome returns a Promise from scrollIntoView, and React would
  // treat a returned value as a cleanup function and crash the chat.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, task, busy]);

  const submit = (e) => {
    e.preventDefault();
    handle(text);
    setText("");
  };
  const last = messages[messages.length - 1];

  return (
    <div className="fixed inset-0 z-50 mx-auto flex max-w-xl flex-col justify-end bg-[rgba(15,31,29,0.55)]" onClick={() => setOpen(false)}>
      <section
        role="dialog"
        aria-label="Ask Carekaki"
        className="flex max-h-[88vh] flex-col rounded-t-3xl bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2">
          <span className="h-1.5 w-10 rounded-full bg-line" />
        </div>
        <div className="flex items-center gap-2 border-b border-mist py-2 pl-4 pr-2">
          {/* The logo is the assistant's face: bounces while listening, ripples while working. */}
          <span className="bg-night flex h-11 w-11 items-center justify-center rounded-full ring-2 ring-gold">
            <LogoMark size={32} onDark state={speech.listening ? "listening" : busy ? "busy" : "idle"} />
          </span>
          <div className="flex-1">
            <h2 className="text-[17px] font-extrabold">Ask Carekaki</h2>
            {(speech.listening || busy) && (
              <p className="text-xs font-bold text-[#a8661a]">{speech.listening ? "Listening…" : "Working on it…"}</p>
            )}
          </div>
          <button
            onClick={() => setSound(!sound)}
            className="min-h-9 rounded-full border border-line px-3 text-xs font-bold"
            aria-pressed={sound}
          >
            {sound ? "Sound on" : "Sound off"}
          </button>
          <button
            onClick={() => setLang(lang === "en-SG" ? "ms-MY" : "en-SG")}
            className="min-h-9 rounded-full border border-line px-3 text-xs font-bold"
            aria-label="Language the mic listens for"
          >
            Mic: {lang === "en-SG" ? "EN" : "BM"}
          </button>
          <button onClick={() => setOpen(false)} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full">
            <Icon name="close" size={22} />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
          {messages.map((m, i) => (
            <div key={i} className={m.from === "me" ? "flex justify-end" : "flex justify-start"}>
              <div
                className={`max-w-[85%] px-3.5 py-2.5 text-[15px] ${
                  m.from === "me" ? "bg-night rounded-[18px_18px_6px_18px] text-white" : "rounded-[18px_18px_18px_6px] bg-mist"
                }`}
              >
                {m.text}
                {m.voice && <p className="mt-1 text-[11px] opacity-75">Voice</p>}
              </div>
            </div>
          ))}
          {busy && <div className="w-14 rounded-[18px_18px_18px_6px] bg-mist px-3.5 py-2.5 text-[15px]">…</div>}
          {!busy && last?.options && last.from === "ai" && (
            <div className="flex flex-wrap gap-2">
              {last.options.map((o, i) => (
                <button
                  key={o}
                  onClick={() => handle(o)}
                  className={`min-h-10 rounded-full border-[1.5px] px-3.5 text-sm font-bold ${
                    i === 0 ? "border-gold bg-gold text-ink" : "border-line bg-white text-ink"
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          )}
          {!busy && last?.from === "ai" && last.picker === "date" && <DatePick onPick={pickDate} />}
          {!busy && last?.from === "ai" && last.picker === "time" && <TimePick onPick={pickTime} />}
          {task && (
            <div className="space-y-2.5 rounded-2xl border-[1.5px] border-line p-3.5">
              <p className="text-xs font-extrabold uppercase text-brand">Doing it for you · {task.title}</p>
              {task.steps.map((s, i) => {
                const done = i < task.current;
                const now = i === task.current;
                return (
                  <div key={s} className={`flex items-center gap-2.5 text-sm ${now ? "font-extrabold" : done ? "font-semibold" : "text-muted"}`}>
                    <span
                      className={`flex h-5.5 w-5.5 flex-none items-center justify-center rounded-full border-2 ${
                        done ? "border-brand bg-brand text-white" : now ? "border-brand" : "border-line"
                      }`}
                    >
                      {done && <Icon name="check" size={12} strokeWidth={3} />}
                    </span>
                    {s}
                  </div>
                );
              })}
            </div>
          )}
          {voiceError && <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-800">{voiceError}</p>}
          <div ref={bottom} />
        </div>

        <form onSubmit={submit} className="flex items-center gap-2.5 border-t border-mist px-3 pb-5 pt-2.5">
          <label htmlFor="ask-input" className="sr-only">
            Message Carekaki
          </label>
          <input
            id="ask-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={speech.listening ? "Listening…" : "Type, or tap the mic"}
            className="h-12 min-w-0 flex-1 rounded-full border-[1.5px] border-line bg-[#f8faf9] px-4 text-[15px]"
          />
          {text.trim() ? (
            <button type="submit" aria-label="Send" className="flex h-14 w-14 flex-none items-center justify-center rounded-full bg-ink text-white">
              <Icon name="send" size={22} />
            </button>
          ) : (
            <button
              type="button"
              aria-label={speech.listening ? "Stop listening" : "Speak"}
              onClick={() => (speech.listening ? speech.stop() : speech.start())}
              className={`flex h-14 w-14 flex-none items-center justify-center rounded-full ${
                speech.listening ? "animate-pulse bg-rose-600 text-white" : "bg-gold text-ink"
              }`}
            >
              <Icon name="mic" size={24} />
            </button>
          )}
        </form>
      </section>
    </div>
  );
}

function DatePick({ onPick }) {
  const [date, setDate] = useState("");
  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
  return (
    <div className="flex flex-wrap gap-2">
      <input
        type="date"
        aria-label="Appointment date"
        min={today}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="min-h-12 rounded-full border-[1.5px] border-brand px-4 text-[15px]"
      />
      <button
        type="button"
        disabled={!date || date < today}
        onClick={() => onPick(date)}
        className="min-h-12 rounded-full bg-brand px-4 text-sm font-bold text-white disabled:opacity-40"
      >
        Choose date
      </button>
    </div>
  );
}


function TimePick({ onPick }) {
  const [time, setTime] = useState("");
  return (
    <div className="flex flex-wrap gap-2">
      <input
        type="time"
        aria-label="Appointment time"
        step="300"
        value={time}
        onChange={(e) => setTime(e.target.value)}
        className="min-h-12 rounded-full border-[1.5px] border-brand px-4 text-[15px]"
      />
      <button
        type="button"
        disabled={!time}
        onClick={() => onPick(time)}
        className="min-h-12 rounded-full bg-brand px-4 text-sm font-bold text-white disabled:opacity-40"
      >
        Choose time
      </button>
    </div>
  );
}
