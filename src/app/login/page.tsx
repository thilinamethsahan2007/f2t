"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  LogIn,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Truck,
  UserPlus,
} from "lucide-react";
import { UserRole } from "@/lib/types";

const DEMO_ACCOUNTS: {
  role: UserRole;
  title: string;
  subtitle: string;
  email: string;
  homePath: string;
  icon: typeof Sprout;
  accent: string;
}[] = [
  {
    role: "FARMER",
    title: "1. Farmer / Producer",
    subtitle: "Upload evening harvest photos, check fair payouts & surplus processing SOPs",
    email: "kamal@f2t.lk",
    homePath: "/farmer",
    icon: Sprout,
    accent: "border-emerald-300 bg-emerald-50/70 text-emerald-900",
  },
  {
    role: "CONSUMER",
    title: "2. Consumer / Buyer",
    subtitle: "Order fresh farm produce & value-added goods, track live delivery on Google Maps",
    email: "anushka@f2t.lk",
    homePath: "/market",
    icon: ShoppingBasket,
    accent: "border-amber-300 bg-amber-50/70 text-amber-900",
  },
  {
    role: "LOGISTICS",
    title: "3. Logistics & Hub Partner",
    subtitle: "Collection points, empty return backhaul lorries, District Hub packing & courier GPS",
    email: "ruwan@f2t.lk",
    homePath: "/logistics",
    icon: Truck,
    accent: "border-sky-300 bg-sky-50/70 text-sky-900",
  },
  {
    role: "ADMIN",
    title: "4. Admin & Moderator",
    subtitle: "VIKI AI Supervisor console, 24h cycle controls, price guardrails & user moderation",
    email: "admin@f2t.lk",
    homePath: "/supervisor",
    icon: ShieldCheck,
    accent: "border-slate-700 bg-slate-900 text-white",
  },
];

const ROLE_DEFAULT_HOME: Record<UserRole, string> = {
  FARMER: "/farmer",
  CONSUMER: "/market",
  LOGISTICS: "/logistics",
  ADMIN: "/supervisor",
};

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [email, setEmail] = useState("kamal@f2t.lk");
  const [password, setPassword] = useState("demo123");

  // Register fields
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("+94 77 ");
  const [regPassword, setRegPassword] = useState("");
  const [regRole, setRegRole] = useState<"FARMER" | "CONSUMER" | "LOGISTICS">("FARMER");
  const [regRegionOrHub, setRegRegionOrHub] = useState("EMBILIPITIYA");

  const finishAuth = (role: UserRole) => {
    window.dispatchEvent(new Event("f2t-auth-changed"));
    router.push(ROLE_DEFAULT_HOME[role]);
    router.refresh();
  };

  const handleDemoSwitch = async (role: UserRole) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoRole: role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed");
      finishAuth(data.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid credentials");
      finishAuth(data.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          phone: regPhone,
          password: regPassword,
          role: regRole,
          regionOrHub: regRegionOrHub,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      finishAuth(data.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          F2T Account Access · 4 Role Portals
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">
          Sign in with your account, create a new Farmer / Consumer / Logistics account, or use 1-click demo access below.
        </p>
      </div>

      {error && (
        <div className="mx-auto max-w-3xl rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 4 Quick Demo Role Cards */}
        <section className="space-y-3 lg:col-span-7">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            1-Click Demo Role Access (Password for manual login: <code>demo123</code>)
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.role}
                  type="button"
                  disabled={busy}
                  onClick={() => handleDemoSwitch(acc.role)}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 cursor-pointer disabled:opacity-60 ${acc.accent}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Icon className="h-5 w-5" />
                      <span className="font-mono text-[10px] opacity-75">
                        {acc.email}
                      </span>
                    </div>
                    <h2 className="mt-2.5 text-base font-extrabold">
                      {acc.title}
                    </h2>
                    <p className="mt-1 text-xs opacity-85 leading-relaxed">
                      {acc.subtitle}
                    </p>
                  </div>
                  <div className="mt-3 text-xs font-bold underline">
                    Enter {acc.role} Portal →
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Standard Sign In / Create Account Form */}
        <section className="rounded-3xl border border-emerald-900/10 bg-white p-6 shadow-sm lg:col-span-5">
          <div className="mb-5 flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 cursor-pointer ${
                mode === "login"
                  ? "bg-white text-emerald-800 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 cursor-pointer ${
                mode === "register"
                  ? "bg-white text-emerald-800 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Create Account</span>
            </button>
          </div>

          {mode === "login" ? (
            <form onSubmit={handlePasswordLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" />
                <span>{busy ? "Signing in..." : "Sign In"}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Account Type
                </label>
                <select
                  value={regRole}
                  onChange={(e) => {
                    const next = e.target.value as
                      | "FARMER"
                      | "CONSUMER"
                      | "LOGISTICS";
                    setRegRole(next);
                    setRegRegionOrHub(
                      next === "CONSUMER" ? "COLOMBO" : "EMBILIPITIYA"
                    );
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                >
                  <option value="FARMER">1. Farmer / Producer</option>
                  <option value="CONSUMER">2. Consumer / Buyer</option>
                  <option value="LOGISTICS">
                    3. Logistics / Collection &amp; Hub Partner
                  </option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Saman Perera"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Region / District Hub
                  </label>
                  <input
                    type="text"
                    value={regRegionOrHub}
                    onChange={(e) => setRegRegionOrHub(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Password (4+ chars)
                </label>
                <input
                  type="password"
                  minLength={4}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>{busy ? "Creating..." : "Create Account & Enter"}</span>
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
