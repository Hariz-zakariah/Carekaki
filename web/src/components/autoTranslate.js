// Whole-app translation. When a language other than English is picked, this watches every
// piece of text on screen (and placeholders / labels), and shows it in that language:
//   1. our own hand translations (i18n.js) are used first,
//   2. anything else is translated by Gemini through the backend (/ui/translate), in batches,
//   3. results are remembered on this phone, so each text is only translated once.
// It only changes what is SHOWN: the app's data and logic stay in English underneath.
// Mark anything that must never be translated with data-no-translate (e.g. what the user typed).
import { api } from "../api.js";
import { dictionaryFor } from "./i18n.js";

const ATTRS = ["placeholder", "aria-label", "title"];
const SKIP = '[data-no-translate],[translate="no"],script,style,textarea,code,svg';
const textState = new WeakMap(); // Text node -> { orig, shown }
const attrState = new WeakMap(); // Element -> { [attr]: { orig, shown } }

let lang = "en";
let cache = {}; // English text -> translation, for the current language
let failed = new Set(); // texts that couldn't be translated this session (shown in English)
let pending = new Set();
let timer = null;
let busy = false;
let observer = null;

const storeKey = (l) => `carekaki-tr-${l}`;
const needsTranslation = (s) => /[A-Za-z]{2}/.test(s);

function lookup(text) {
  const core = text.trim();
  if (!core || !needsTranslation(core) || failed.has(core)) return text;
  const tr = cache[core];
  if (tr === undefined) {
    pending.add(core);
    schedule();
    return null;
  }
  return text.replace(core, tr); // keep the spaces around it
}

const origOf = (node) => {
  const st = textState.get(node);
  return st && node.nodeValue === st.shown ? st.orig : node.nodeValue;
};

// Several text pieces side by side (e.g. "2", " of ", "4", " taken") are translated as one sentence.
function translateGroup(nodes) {
  const origs = nodes.map(origOf);
  const target = lang === "en" ? origs.join("") : lookup(origs.join(""));
  nodes.forEach((n, i) => {
    let shown;
    if (lang === "en") shown = origs[i];
    else if (target === null) shown = n.nodeValue; // not ready yet: leave as is
    else shown = nodes.length === 1 ? target : i === 0 ? target : "";
    if (n.nodeValue !== shown) n.nodeValue = shown;
    textState.set(n, { orig: origs[i], shown });
  });
}

function translateAttrs(el) {
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const states = attrState.get(el) || {};
    const cur = el.getAttribute(a);
    const st = states[a];
    const orig = st && cur === st.shown ? st.orig : cur;
    const tr = lang === "en" ? orig : lookup(orig);
    const shown = tr === null ? cur : tr;
    if (shown !== cur) el.setAttribute(a, shown);
    states[a] = { orig, shown };
    attrState.set(el, states);
  }
}

function pass(root) {
  if (!root) return;
  const el = root.nodeType === 1 ? root : root.parentElement;
  if (!el || el.closest(SKIP)) return;
  const done = new Set();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = el; node; node = walker.nextNode()) {
    if (node.nodeType === 1) {
      if (node !== el && node.matches(SKIP)) continue;
      translateAttrs(node);
      continue;
    }
    const parent = node.parentElement;
    if (!parent || done.has(parent) || parent.closest(SKIP)) continue;
    const kids = [...parent.childNodes];
    if (kids.length > 1 && kids.every((k) => k.nodeType === 3)) {
      done.add(parent);
      translateGroup(kids);
    } else {
      translateGroup([node]);
    }
  }
}

function schedule() {
  if (timer || busy) return;
  timer = setTimeout(flush, 120);
}

async function flush() {
  timer = null;
  if (lang === "en" || pending.size === 0) return;
  busy = true;
  const forLang = lang;
  const batch = [...pending].slice(0, 100);
  batch.forEach((t) => pending.delete(t));
  try {
    const res = await api("/ui/translate", { method: "POST", body: { lang: forLang, texts: batch }, timeout: 45000 });
    if (forLang !== lang) return;
    batch.forEach((t, i) => {
      const out = res.texts?.[i];
      if (res.fallback || typeof out !== "string") failed.add(t);
      else cache[t] = out;
    });
    try {
      localStorage.setItem(storeKey(forLang), JSON.stringify(cache));
    } catch {
      /* storage full: keep it in memory only */
    }
  } catch {
    batch.forEach((t) => failed.add(t)); // backend unreachable: keep English for now
  } finally {
    busy = false;
  }
  pass(document.body);
  if (pending.size) schedule();
}

export function startAutoTranslate(newLang) {
  lang = newLang || "en";
  failed = new Set();
  pending = new Set();
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(storeKey(lang)) || "{}");
  } catch {
    saved = {};
  }
  cache = { ...saved, ...dictionaryFor(lang) };
  pass(document.body);
  if (!observer) {
    observer = new MutationObserver((records) => {
      const roots = new Set();
      for (const r of records) {
        if (r.type === "characterData") roots.add(r.target.parentElement);
        else if (r.type === "attributes") roots.add(r.target);
        else r.addedNodes.forEach((n) => roots.add(n.nodeType === 3 ? n.parentElement : n));
      }
      roots.forEach((r) => r && r.isConnected && pass(r));
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
}
