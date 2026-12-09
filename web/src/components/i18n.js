// App language and text size, saved on this phone.
// Hand translations for the main screens. Everything else on screen is translated
// automatically (see autoTranslate.js). Translations should be checked by a native speaker.
import { useSyncExternalStore } from "react";

// name: in its own language. en: the English name, shown small underneath.
// The first four have hand translations; the rest are translated by Gemini (autoTranslate.js).
export const LANGUAGES = [
  { id: "en", name: "English", en: "English" },
  { id: "zh", name: "中文", en: "Mandarin" },
  { id: "ms", name: "Bahasa Melayu", en: "Malay" },
  { id: "ta", name: "தமிழ்", en: "Tamil" },
  { id: "yue", name: "粤语", en: "Cantonese" },
  { id: "hi", name: "हिन्दी", en: "Hindi" },
  { id: "bn", name: "বাংলা", en: "Bengali" },
  { id: "id", name: "Bahasa Indonesia", en: "Indonesian" },
  { id: "tl", name: "Filipino", en: "Tagalog" },
  { id: "my", name: "မြန်မာ", en: "Burmese" },
];
export const TEXT_SIZES = [
  { id: "normal", zoom: 1 },
  { id: "large", zoom: 1.12 },
  { id: "xl", zoom: 1.25 },
];

const S = {
  // Login
  loginPre: { en: "Care that keeps you ", zh: "让您活得", ms: "Penjagaan yang membantu anda ", ta: "" },
  loginEm: { en: "independent.", zh: "独立自主", ms: "berdikari.", ta: "சுயசார்புடன்" },
  loginPost: { en: "", zh: "的健康助手。", ms: "", ta: " வாழ உதவும் பராமரிப்பு." },
  loginSub: {
    en: "Your own health, managed your way. Family can help, only when you say yes.",
    zh: "自己的健康，自己做主。家人只有在您同意后才能帮忙。",
    ms: "Kesihatan anda, cara anda. Keluarga boleh membantu, hanya jika anda setuju.",
    ta: "உங்கள் உடல்நலம், உங்கள் வழியில். நீங்கள் ஒப்புக்கொண்டால் மட்டுமே குடும்பத்தினர் உதவ முடியும்.",
  },
  singpass: { en: "Log in with Singpass", zh: "使用 Singpass 登录", ms: "Log masuk dengan Singpass", ta: "Singpass மூலம் உள்நுழைக" },
  faceId: { en: "Face ID / fingerprint", zh: "面容 ID / 指纹", ms: "Face ID / cap jari", ta: "Face ID / கைரேகை" },
  demoHint: {
    en: "Demo: tap Singpass and pick Siti Aminah or Daniel Tan.",
    zh: "演示：点 Singpass，选择 Siti Aminah 或 Daniel Tan。",
    ms: "Demo: tekan Singpass dan pilih Siti Aminah atau Daniel Tan.",
    ta: "டெமோ: Singpass-ஐத் தட்டி Siti Aminah அல்லது Daniel Tan-ஐத் தேர்ந்தெடுக்கவும்.",
  },
  language: { en: "Language", zh: "语言", ms: "Bahasa", ta: "மொழி" },

  // Bottom bar
  navHome: { en: "Home", zh: "首页", ms: "Utama", ta: "முகப்பு" },
  navServices: { en: "Services", zh: "服务", ms: "Perkhidmatan", ta: "சேவைகள்" },
  navProfile: { en: "Profile", zh: "我的", ms: "Profil", ta: "சுயவிவரம்" },

  // Home
  morning: { en: "Good morning", zh: "早上好", ms: "Selamat pagi", ta: "காலை வணக்கம்" },
  afternoon: { en: "Good afternoon", zh: "下午好", ms: "Selamat petang", ta: "மதிய வணக்கம்" },
  evening: { en: "Good evening", zh: "晚上好", ms: "Selamat malam", ta: "மாலை வணக்கம்" },
  attention: { en: "Needing your attention", zh: "需要您处理", ms: "Perlu perhatian anda", ta: "உங்கள் கவனம் தேவை" },
  services: { en: "Services", zh: "服务", ms: "Perkhidmatan", ta: "சேவைகள்" },
  seeAll: { en: "See all", zh: "查看全部", ms: "Lihat semua", ta: "அனைத்தும்" },
  allGood: {
    en: "All good. Nothing needs you right now.",
    zh: "一切正常，目前没有需要处理的事项。",
    ms: "Semua baik. Tiada apa perlu dibuat sekarang.",
    ta: "எல்லாம் சரி. இப்போது எதுவும் தேவையில்லை.",
  },

  // Services
  justAsk: { en: "Just ask Carekaki", zh: "问问 Carekaki", ms: "Tanya Carekaki", ta: "Carekaki-யிடம் கேளுங்கள்" },
  justAskEg: { en: "\"Book my eye check next week\"", zh: "「帮我预约下周的眼科检查」", ms: "\"Buat temu janji mata minggu depan\"", ta: "\"அடுத்த வாரம் கண் பரிசோதனைக்கு முன்பதிவு செய்\"" },
  groupHealth: { en: "Your health", zh: "您的健康", ms: "Kesihatan anda", ta: "உங்கள் உடல்நலம்" },
  groupMoney: { en: "Money and support", zh: "费用与援助", ms: "Wang dan bantuan", ta: "பணம் மற்றும் உதவி" },
  groupPeople: { en: "People", zh: "家人", ms: "Keluarga", ta: "நபர்கள்" },
  "Appointments": { en: "Appointments", zh: "预约", ms: "Temu janji", ta: "சந்திப்புகள்" },
  "Medicines": { en: "Medicines", zh: "药物", ms: "Ubat", ta: "மருந்துகள்" },
  "Health records": { en: "Health records", zh: "健康记录", ms: "Rekod kesihatan", ta: "சுகாதாரப் பதிவுகள்" },
  "Payments": { en: "Payments", zh: "付款", ms: "Bayaran", ta: "கட்டணங்கள்" },
  "Refill": { en: "Refill", zh: "补药", ms: "Tambah ubat", ta: "மருந்து நிரப்பல்" },
  "AI summary": { en: "AI summary", zh: "AI 摘要", ms: "Ringkasan AI", ta: "AI சுருக்கம்" },
  "CHAS": { en: "CHAS", zh: "CHAS", ms: "CHAS", ta: "CHAS" },
  "Family & Carers": { en: "Family & Carers", zh: "家人与照顾者", ms: "Keluarga & Penjaga", ta: "குடும்பம் & பராமரிப்பாளர்" },
  "Schemes": { en: "Schemes", zh: "援助计划", ms: "Skim bantuan", ta: "உதவித் திட்டங்கள்" },
  "Messages": { en: "Messages", zh: "信息", ms: "Mesej", ta: "செய்திகள்" },

  // Notifications
  notifications: { en: "Notifications", zh: "通知", ms: "Pemberitahuan", ta: "அறிவிப்புகள்" },
  noNotifications: { en: "You're all caught up.", zh: "没有新通知。", ms: "Tiada pemberitahuan baharu.", ta: "புதிய அறிவிப்புகள் இல்லை." },
  nMedTimes: { en: "New medicine times to confirm", zh: "新的服药时间待确认", ms: "Waktu ubat baharu untuk disahkan", ta: "உறுதிப்படுத்த புதிய மருந்து நேரங்கள்" },
  nMedTimesSub: { en: "Set by AI from {doc}", zh: "AI 根据 {doc} 设定", ms: "Ditetapkan oleh AI daripada {doc}", ta: "{doc} இலிருந்து AI அமைத்தது" },
  nBill: { en: "Bill to pay: {what}", zh: "待付账单：{what}", ms: "Bil perlu dibayar: {what}", ta: "செலுத்த வேண்டிய கட்டணம்: {what}" },
  nRefill: { en: "{name} runs out in {n} days", zh: "{name} 将在 {n} 天后用完", ms: "{name} akan habis dalam {n} hari", ta: "{name} {n} நாட்களில் தீர்ந்துவிடும்" },
  nRefillSub: { en: "Get a refill delivered", zh: "安排送药上门", ms: "Dapatkan ubat dihantar", ta: "மருந்தை வீட்டுக்கு வரவழைக்கவும்" },
  nQueue: { en: "Queue registration open: {title}", zh: "可以排队登记：{title}", ms: "Pendaftaran giliran dibuka: {title}", ta: "வரிசைப் பதிவு திறந்துள்ளது: {title}" },
  nRequest: { en: "{name} wants to be your caregiver", zh: "{name} 想成为您的照顾者", ms: "{name} mahu menjadi penjaga anda", ta: "{name} உங்கள் பராமரிப்பாளராக இருக்க விரும்புகிறார்" },
  nInvite: { en: "{name} invited you to be their caregiver", zh: "{name} 邀请您成为照顾者", ms: "{name} menjemput anda menjadi penjaga", ta: "{name} உங்களை பராமரிப்பாளராக அழைத்துள்ளார்" },

  // Settings
  settings: { en: "Settings", zh: "设置", ms: "Tetapan", ta: "அமைப்புகள்" },
  settingsSub: { en: "Text size, reminders", zh: "字体大小、提醒", ms: "Saiz teks, peringatan", ta: "எழுத்து அளவு, நினைவூட்டல்கள்" },
  prefLanguage: { en: "Preferred language", zh: "首选语言", ms: "Bahasa pilihan", ta: "விருப்ப மொழி" },
  prefLanguageSub: {
    en: "Changes the whole app, and your Telegram reminders where available.",
    zh: "更改整个应用的语言，以及可用时的 Telegram 提醒语言。",
    ms: "Menukar bahasa seluruh aplikasi, dan peringatan Telegram jika ada.",
    ta: "முழு செயலியின் மொழியையும், கிடைக்கும் இடங்களில் Telegram நினைவூட்டல்களையும் மாற்றும்.",
  },
  reminderLangNote: {
    en: "Telegram reminders can be in English, Mandarin, Malay or Tamil. Other languages keep reminders in {lang}.",
    zh: "Telegram 提醒支持英文、中文、马来文或淡米尔文。其他语言的提醒将保持为{lang}。",
    ms: "Peringatan Telegram boleh dalam Bahasa Inggeris, Mandarin, Melayu atau Tamil. Bahasa lain kekal dalam {lang}.",
    ta: "Telegram நினைவூட்டல்கள் ஆங்கிலம், மாண்டரின், மலாய் அல்லது தமிழில் இருக்கலாம். பிற மொழிகளுக்கு நினைவூட்டல்கள் {lang} இல் தொடரும்.",
  },
  reminderVoice: { en: "Reminder voice notes", zh: "提醒语音", ms: "Nota suara peringatan", ta: "நினைவூட்டல் குரல் செய்திகள்" },
  onTelegramIn: { en: "On Telegram, in {lang}", zh: "通过 Telegram，{lang}", ms: "Di Telegram, dalam {lang}", ta: "Telegram-இல், {lang} இல்" },
  offWord: { en: "Off", zh: "已关闭", ms: "Dimatikan", ta: "நிறுத்தப்பட்டது" },
  preferences: { en: "Preferences", zh: "偏好", ms: "Pilihan", ta: "விருப்பங்கள்" },
  telegramReminders: { en: "Telegram voice-note reminders", zh: "Telegram 语音提醒", ms: "Peringatan nota suara Telegram", ta: "Telegram குரல் நினைவூட்டல்கள்" },
  appReminders: { en: "In-app reminders", zh: "应用内提醒", ms: "Peringatan dalam aplikasi", ta: "செயலியில் நினைவூட்டல்கள்" },
  appLanguage: { en: "App language", zh: "应用语言", ms: "Bahasa aplikasi", ta: "செயலி மொழி" },
  textSize: { en: "Text size", zh: "字体大小", ms: "Saiz teks", ta: "எழுத்து அளவு" },
  size_normal: { en: "Normal", zh: "标准", ms: "Biasa", ta: "இயல்பு" },
  size_large: { en: "Large", zh: "大", ms: "Besar", ta: "பெரியது" },
  size_xl: { en: "Extra large", zh: "特大", ms: "Sangat besar", ta: "மிகப் பெரியது" },
  reminders: { en: "Reminders", zh: "提醒", ms: "Peringatan", ta: "நினைவூட்டல்கள்" },
  medReminders: { en: "Medicine reminders on Telegram", zh: "Telegram 服药提醒", ms: "Peringatan ubat di Telegram", ta: "Telegram-இல் மருந்து நினைவூட்டல்கள்" },
  apptReminders: { en: "Appointment reminders", zh: "预约提醒", ms: "Peringatan temu janji", ta: "சந்திப்பு நினைவூட்டல்கள்" },
  on: { en: "On", zh: "开", ms: "Hidup", ta: "இயக்கம்" },
  off: { en: "Off", zh: "关", ms: "Tutup", ta: "நிறுத்தம்" },
};

const LANG = "carekaki-lang";
const SIZE = "carekaki-text-size";
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
};
const read = () => `${localStorage.getItem(LANG) || "en"}|${localStorage.getItem(SIZE) || "normal"}`;

// Apply the text size to the whole app (zoom scales everything, including fixed px sizes).
export function applyTextSize(id = localStorage.getItem(SIZE) || "normal") {
  const size = TEXT_SIZES.find((s) => s.id === id) || TEXT_SIZES[0];
  document.documentElement.style.zoom = String(size.zoom);
}

export function setLang(id) {
  localStorage.setItem(LANG, id);
  document.documentElement.lang = id;
  emit();
}
export function setTextSize(id) {
  localStorage.setItem(SIZE, id);
  applyTextSize(id);
  emit();
}

// t("key", { name: "Daniel" }): the text in the chosen language, English if missing.
export function translate(lang, key, vars) {
  let s = S[key]?.[lang] ?? S[key]?.en ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

// English -> language map from the hand translations (used first by autoTranslate).
export function dictionaryFor(lang) {
  const out = {};
  if (lang === "en") return out;
  for (const v of Object.values(S)) {
    if (!v.en || !v[lang] || v.en.includes("{")) continue;
    out[v.en.trim()] = v[lang].trim();
    out[v[lang].trim()] = v[lang].trim(); // already translated: leave it
  }
  return out;
}

export function useLang() {
  const raw = useSyncExternalStore(subscribe, read);
  const [lang, size] = raw.split("|");
  return { lang, size, t: (key, vars) => translate(lang, key, vars) };
}
