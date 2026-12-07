// The service tiles shown on Home and on the Services page (HealthHub-style e-services + Carekaki add-ons).
// `ask` = open the assistant with this request instead of a page.
export const SERVICES = [
  { label: "Appointments", icon: "calendar", to: "/appointments" },
  { label: "Book visit", icon: "book", ask: "Book a doctor" },
  { label: "Medicines", icon: "pill", to: "/medicines" },
  { label: "Refill", icon: "pill", to: "/refill" },
  { label: "Payments", icon: "card", to: "/payments" },
  { label: "Lab results", icon: "chart", to: "/health-records?tab=labs" },
  { label: "Records", icon: "records", to: "/health-records" },
  { label: "AI summary", icon: "heart", to: "/health" },
  { label: "Vaccinations", icon: "shield", to: "/health-records?tab=immunisations" },
  { label: "CHAS", icon: "id", to: "/chas" },
  { label: "Schemes", icon: "shield", to: "/schemes" },
  { label: "Family access", icon: "family", to: "/family" },
  { label: "Messages", icon: "chat", to: "/messages" },
  { label: "Upload doc", icon: "upload", to: "/records" },
  { label: "Calendar", icon: "calendar", to: "/calendar" },
];

// Shown on Home (first 8).
export const HOME_SERVICES = SERVICES.slice(0, 8);
