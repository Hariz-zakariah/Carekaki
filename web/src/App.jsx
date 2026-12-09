import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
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
import LockScreen from "./components/LockScreen.jsx";
import LoginScreen from "./components/LoginScreen.jsx";
import { AssistantProvider } from "./components/assistant.jsx";
import { loggedIn, setViewing, useDemo } from "./components/demoState.js";
import { isCarePath } from "./components/services.js";
import { Icon } from "./components/icons.jsx";
import { Badge, useBadges } from "./components/badges.jsx";

const NAV = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/services", label: "Services", icon: "services" },
  { to: "/profile", label: "Profile", icon: "profile" },
];

export default function App() {
  const [unlocked, setUnlocked] = useState(
    sessionStorage.getItem("carekaki-unlocked") === "1" || localStorage.getItem("carekaki-lock") === "off"
  );
  const { subject, viewing } = useDemo();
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
  if (!loggedIn()) return <LoginScreen onLogin={() => setUnlocked(true)} />;
  if (!unlocked) return <LockScreen onUnlock={unlock} />;
  return (
    <AssistantProvider>
      <div className="mx-auto flex min-h-screen max-w-xl flex-col bg-mist">
        <CaringBar />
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


// Slim bar at the very top while you're looking after someone, so it's always clear whose info this is.
function CaringBar() {
  const { proxy, nickname } = useDemo();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!proxy) return null;
  return (
    <div className="sticky top-0 z-30 flex items-center gap-2 bg-amber-100 px-4 py-2 text-sm text-amber-950">
      <span className="h-2.5 w-2.5 flex-none rounded-full bg-emerald-500" />
      <span className="flex-1">
        Caring for <b>{nickname}</b>
        {pathname !== "/caring" && (
          <Link to="/caring" className="ml-2 font-semibold underline">
            Their services
          </Link>
        )}
      </span>
      <button
        onClick={() => {
          setViewing("me");
          navigate("/family");
        }}
        className="h-8 rounded-full bg-white px-3 font-bold"
      >
        Done
      </button>
    </div>
  );
}

// Bottom bar. Services shows how many things are waiting (bills, requests, medicine times...).
function NavBar() {
  const { total } = useBadges();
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
            `flex min-h-[68px] flex-col items-center justify-center gap-1 text-xs ${
              isActive ? "font-bold text-brand" : "font-medium text-[#5e6e6b]"
            }`
          }
        >
          <span className="relative">
            <Icon name={n.icon} />
            {n.to === "/services" && <Badge count={total} className="absolute -right-3 -top-2" />}
          </span>
          {n.label}
        </NavLink>
      ))}
    </nav>
  );
}
