import { NavLink, Route, Routes, Link } from "react-router-dom";
import Today from "./pages/Today.jsx";
import CalendarPage from "./pages/Calendar.jsx";
import Records from "./pages/Records.jsx";
import RecordReview from "./pages/RecordReview.jsx";
import Health from "./pages/Health.jsx";
import Messages from "./pages/Messages.jsx";
import Schemes from "./pages/Schemes.jsx";
import Family from "./pages/Family.jsx";

const NAV = [
  { to: "/", label: "Today", icon: "☀️" },
  { to: "/calendar", label: "Calendar", icon: "📅" },
  { to: "/records", label: "Records", icon: "📄" },
  { to: "/health", label: "Health", icon: "💊" },
  { to: "/messages", label: "Chat", icon: "💬" },
];

export default function App() {
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-teal-700 px-4 py-3 text-white">
        <Link to="/" className="text-lg font-bold tracking-tight">
          Carekaki
        </Link>
        <nav className="flex gap-3 text-sm">
          <Link to="/schemes" className="opacity-90 hover:opacity-100">Schemes</Link>
          <Link to="/family" className="opacity-90 hover:opacity-100">Family</Link>
        </nav>
      </header>

      <main className="flex-1 space-y-4 p-4 pb-24">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/records" element={<Records />} />
          <Route path="/records/:id" element={<RecordReview />} />
          <Route path="/health" element={<Health />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/schemes" element={<Schemes />} />
          <Route path="/family" element={<Family />} />
        </Routes>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto grid max-w-xl grid-cols-5 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === "/"}
            className={({ isActive }) =>
              `flex flex-col items-center py-2 text-xs ${isActive ? "font-semibold text-teal-700" : "text-stone-500"}`
            }
          >
            <span className="text-lg" aria-hidden>{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
