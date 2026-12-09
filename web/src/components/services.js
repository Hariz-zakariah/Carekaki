// Service tiles on Home and the Services page (HealthHub-style e-services + Carekaki add-ons).
// `ask` = open the assistant with this request instead of a page.
// `ownerOnly` = never shared with a caregiver.
// `care` = shared with a caregiver once the person accepts (shown on their page in Family & Carers).
export const SERVICES = [
  { label: "Appointments", icon: "calendar", to: "/appointments", care: true },
  { label: "Medicines", icon: "pill", to: "/medicines", care: true },
  { label: "Health records", icon: "records", to: "/health-records", care: true },
  { label: "Payments", icon: "card", to: "/payments", ownerOnly: true },
  { label: "Refill", icon: "pill", to: "/refill", care: true },
  { label: "AI summary", icon: "heart", to: "/health", care: true },
  { label: "CHAS", ownerOnly: true, icon: "id", to: "/chas" },
  { label: "Family & Carers", icon: "family", to: "/family", ownerOnly: true },
  { label: "Schemes", icon: "shield", to: "/schemes" },
  { label: "Messages", icon: "chat", to: "/messages" },
];

// Shown on Home (first 8).
export const HOME_SERVICES = SERVICES.slice(0, 8);

// What a caregiver can open for someone who accepted them.
export const CARE_SERVICES = SERVICES.filter((s) => s.care);
// Pages a caregiver can be on while looking after someone. Going anywhere else
// (Home, Services, Profile...) takes you back to your own info.
export const CARE_PATHS = ["/caring", "/appointments", "/medicines", "/calendar", "/health-records", "/records", "/refill", "/health"];
export const isCarePath = (path) => CARE_PATHS.some((p) => path === p || path.startsWith(p + "/"));
