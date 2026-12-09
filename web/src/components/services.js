// Service tiles on Home and the Services page (HealthHub-style e-services + Carekaki add-ons).
// `ask` = open the assistant with this request instead of a page.
// `ownerOnly` = greyed out when a caregiver is viewing someone else's account.
export const SERVICES = [
  { label: "Appointments", icon: "calendar", to: "/appointments" },
  { label: "Medicines", icon: "pill", to: "/medicines" },
  { label: "Health records", icon: "records", to: "/health-records" },
  { label: "Payments", icon: "card", to: "/payments", ownerOnly: true },
  { label: "Refill", icon: "pill", to: "/refill" },
  { label: "AI summary", icon: "heart", to: "/health" },
  { label: "CHAS", ownerOnly: true, icon: "id", to: "/chas" },
  { label: "Family & Carers", icon: "family", to: "/family", ownerOnly: true },
  { label: "Schemes", icon: "shield", to: "/schemes" },
  { label: "Messages", icon: "chat", to: "/messages" },
];

// Shown on Home (first 8).
export const HOME_SERVICES = SERVICES.slice(0, 8);
