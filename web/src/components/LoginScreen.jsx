// Log in, like a real app. MOCK: two demo accounts, any password works.
// (A real launch would use Singpass, as HealthHub does.)
import { useState } from "react";
import { login } from "./demoState.js";
import { Logo, LogoArc } from "./Logo.jsx";

const ACCOUNTS = {
  aminah: { phone: "grandma", name: "Siti Aminah" },
  daniel: { phone: "daniel", name: "Daniel Tan" },
};

export default function LoginScreen({ onLogin }) {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const account = ACCOUNTS[user.trim().toLowerCase()];
    if (!account) return setError("We couldn't find that account. Try aminah or daniel.");
    if (!password) return setError("Please enter your password.");
    login(account.phone);
    onLogin();
  };

  const field =
    "mt-1.5 h-[52px] w-full rounded-2xl border border-white/25 bg-white/[0.07] px-4 text-[17px] text-white placeholder:text-white/40 focus:border-gold focus:outline-none";
  return (
    <div className="bg-night relative mx-auto flex min-h-screen max-w-xl flex-col overflow-hidden px-6 pb-8 pt-14 text-white">
      <LogoArc className="-right-40 top-10" />
      <div className="relative space-y-4">
        <Logo size={40} onDark textClass="text-[22px]" />
        <h1 className="pt-8 text-[44px] font-extrabold leading-[1.05] tracking-tight">
          Care that keeps you <span className="text-gold">independent.</span>
        </h1>
        <p className="text-base leading-relaxed text-night-text">Your own health, managed your way. Family can help, only when you say yes.</p>
      </div>

      <form onSubmit={submit} className="relative mt-auto space-y-3 rounded-[28px] border border-white/15 bg-white/[0.08] p-5 pt-6 backdrop-blur-sm">
        <h2 className="sr-only">Log in</h2>
        <label className="block text-sm font-bold text-[#d8ebe7]">
          Username
          <input value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" placeholder="e.g. aminah" className={field} />
        </label>
        <label className="block text-sm font-bold text-[#d8ebe7]">
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className={field} />
        </label>
        {error && <p className="rounded-xl bg-rose-100 p-2.5 text-sm font-semibold text-rose-900">{error}</p>}
        <button type="submit" className="h-14 w-full rounded-full bg-gold text-lg font-extrabold text-ink">
          Log in
        </button>
        <p className="text-center text-[13px] text-night-text">
          Demo: <b className="text-white">aminah</b> (Grandma) or <b className="text-white">daniel</b> (grandson). Any password.
        </p>
      </form>
    </div>
  );
}
