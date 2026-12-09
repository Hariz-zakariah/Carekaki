// Log in, like a real app. MOCK: two demo accounts, any password works.
// (A real launch would use Singpass, as HealthHub does.)
import { useState } from "react";
import { login } from "./demoState.js";
import { Logo } from "./Logo.jsx";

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

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-between bg-brand px-6 pb-10 pt-16 text-white">
      <div>
        <Logo size={52} onDark textClass="text-3xl" />
        <p className="mt-2 text-lg opacity-90">Your health, made simple.</p>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-5 text-ink">
        <h1 className="text-xl font-extrabold">Log in</h1>
        <label className="block text-sm font-semibold">
          Username
          <input
            value={user}
            onChange={(e) => setUser(e.target.value)}
            autoComplete="username"
            className="mt-1 h-12 w-full rounded-xl border-[1.5px] border-line px-3 text-base"
          />
        </label>
        <label className="block text-sm font-semibold">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="mt-1 h-12 w-full rounded-xl border-[1.5px] border-line px-3 text-base"
          />
        </label>
        {error && <p className="rounded-xl bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
        <button type="submit" className="h-12 w-full rounded-full bg-ink text-base font-bold text-white">
          Log in
        </button>
        <p className="text-center text-xs text-muted">
          Demo accounts: <b>aminah</b> (Grandma) or <b>daniel</b> (her grandson). Any password works.
        </p>
      </form>

      <p className="text-center text-xs opacity-80">Sample data only. A real launch would log in with Singpass.</p>
    </div>
  );
}
