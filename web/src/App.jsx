import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import Home from "./pages/Home.jsx";
import Medicines from "./pages/Today.jsx";
import CalendarPage from "./pages/Calendar.jsx";
import Records from "./pages/Records.jsx";
import RecordReview from "./pages/RecordReview.jsx";
import Health from "./pages/Health.jsx";
import Messages from "./pages/Messages.jsx";
import Schemes from "./pages/Schemes.jsx";
import Family from "./pages/Family.jsx";
import Services from "./pages/Services.jsx";
import Profile from "./pages/Profile.jsx";
import Appointments from "./pages/Appointments.jsx";
import Payments from "./pages/Payments.jsx";
import Refill from "./pages/Refill.jsx";
import HealthRecords from "./pages/HealthRecords.jsx";
import Chas from "./pages/Chas.jsx";
import CareFor from "./pages/CareFor.jsx";
import GpClinic from "./pages/GpClinic.jsx";
import LockScreen from "./components/LockScreen.jsx";
import LoginScreen from "./components/LoginScreen.jsx";
import { AssistantProvider } from "./components/assistant.jsx";
import { loggedIn, setViewing, useDemo } from "./components/demoState.js";
import { isCarePath } from "./components/services.js";
import { Icon } from "./components/icons.jsx";
import { Badge, useBadges } from "./components/badges.jsx";
import Settings from "./pages/Settings.jsx";
import { useLang } from "./components/i18n.js";
import { startAutoTranslate } from "./components/autoTranslate.js";

const NAV = [
  { to: "/", label: "navHome", icon: "home" },
  { to: "/services", label: "navServices", icon: "services" },
  { to: "/profile", label: "navProfile", icon: "profile" },
];

export default function App() {
  const [unlocked, setUnlocked] = useState(
    sessionStorage.getItem("carekaki-unlocked") === "1" || localStorage.getItem("carekaki-lock") === "off"
  );
  const { subject, viewing } = useDemo();
  const { lang } = useLang();
  // Show every text on screen in the chosen language.
  useEffect(() => {
    startAutoTranslate(lang);
  }, [lang]);
  const { pathname } = useLocation();
  // Looking after someone only lasts while you're on the pages shared with you.
  // Going to Home, Services, Profile, Payments... takes you back to your own info.
  const leaving = viewing === "senior" && !isCarePath(pathname);
  useEffect(() => {
    if (leaving) setViewing("me");
  }, [leaving]);
  const unlock = () => {
    sessionStorage.setItem("carekaki-unlocked", "1");
    setUnlocked(true);
  };
  // The GP clinic view is a separate screen on the clinic computer: no patient login or lock.
  if (pathname.startsWith("/gp")) return <GpClinic />;
  if (!loggedIn()) return <LoginScreen onLogin={() => setUnlocked(true)} />;
  if (!unlocked) return <LockScreen onUnlock={unlock} />;
  return (
    <AssistantProvider>
      <div className="mx-auto flex min-h-screen max-w-xl flex-col bg-mist">
        {/* key: switching whose info we show reloads every page with the right person's data */}
        <main key={subject} className="flex-1 space-y-4 p-4 pb-40">
          {leaving ? null : (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/medicines" element={<Medicines />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/records" element={<Records />} />
            <Route path="/records/:id" element={<RecordReview />} />
            <Route path="/health" element={<Health />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/schemes" element={<Schemes />} />
            <Route path="/family" element={<Family />} />
            <Route path="/services" element={<Services />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/appointments" element={<Appointments />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/refill" element={<Refill />} />
            <Route path="/health-records" element={<HealthRecords />} />
            <Route path="/chas" element={<Chas />} />
            <Route path="/caring" element={<CareFor />} />
          </Routes>
          )}
        </main>

        <NavBar />
      </div>
    </AssistantProvider>
  );
}


// Bottom bar. Services shows how many things are waiting (bills, requests, medicine times...).
function NavBar() {
  const { total } = useBadges();
  const { t } = useLang();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto grid max-w-xl grid-cols-3 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === "/"}
          className={({ isActive }) =>
            // Active: icon and label in the same deep gold (dark enough to read on white).
            // Hover: a soft gold pill behind the icon, and the tab colours warm up.
            `group relative flex min-h-[68px] flex-col items-center justify-center gap-1 text-xs transition-colors ${
              isActive ? "font-extrabold text-[#a06912]" : "font-medium text-[#5e6e6b] hover:text-[#a06912]"
            }`
          }
        >
          {({ isActive }) => (
            <>
          <span
            className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-all duration-150 group-hover:-translate-y-0.5 ${
              isActive ? "bg-[#fbf1df]" : "group-hover:bg-[#fbf1df]"
            }`}
          >
            <Icon name={n.icon} strokeWidth={isActive ? 2.75 : 2} />
            {n.to === "/services" && <Badge count={total} className="absolute -right-1 -top-2" />}
          </span>
          {t(n.label)}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
