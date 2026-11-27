"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Cpu,
  Leaf,
  LogIn,
  ShoppingBasket,
  Sprout,
  TrendingUp,
  Truck,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { CycleBanner } from "@/components/CycleBanner";
import { SriLankaNetworkMap } from "@/components/SriLankaNetworkMap";
import { useF2TState } from "@/lib/use-f2t-state";
import { UserRole } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const { snapshot, loading, busy, advanceCycle, resetCycle, refresh } = useF2TState();

  const quickEnterRole = async (role: UserRole, path: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demoRole: role }),
    });
    if (res.ok) {
      window.dispatchEvent(new Event("f2t-auth-changed"));
      await refresh();
      router.push(path);
    }
  };

  if (loading || !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="animate-pulse space-y-4">
          <div className="h-36 rounded-2xl bg-emerald-900/10" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="h-28 rounded-2xl bg-emerald-900/10" />
            <div className="h-28 rounded-2xl bg-emerald-900/10" />
            <div className="h-28 rounded-2xl bg-emerald-900/10" />
            <div className="h-28 rounded-2xl bg-emerald-900/10" />
          </div>
        </div>
      </div>
    );
  }

  const { kpis } = snapshot;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/30">
              <Leaf className="h-3.5 w-3.5" />
              <span>DevFest AI Kasthiram · Track 2: Sustainability</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Zero Harvest Waste. Direct Farmer Profits. Under 24 Hours.
            </h1>
            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed">
              <strong>F2T (Farm-to-Table &amp; Transformation)</strong> eliminates agricultural middlemen in Sri Lanka through a VIKI-style central AI supervisor. Farmers upload harvest photos before 8 PM, a statistical engine sets fair guardrail prices until midnight, empty return-leg lorries haul fresh orders to District Hubs before 6 PM, and unsold surplus is diverted into farmer-operated banana chips, sun-dried mango, and jams.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link
                href="/farmer"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow hover:bg-amber-300 transition-colors"
              >
                <Sprout className="h-4 w-4" />
                Upload Harvest (Farmer)
              </Link>
              <Link
                href="/market"
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/25 transition-colors"
              >
                <ShoppingBasket className="h-4 w-4" />
                Shop Direct &amp; Value-Added
              </Link>
              <Link
                href="/supervisor"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/25 px-4 py-2.5 text-sm font-semibold text-emerald-100 ring-1 ring-emerald-400/40 hover:bg-emerald-500/35 transition-colors"
              >
                <Cpu className="h-4 w-4" />
                Open VIKI AI Console
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-2xl bg-black/25 p-4 ring-1 ring-white/15 min-w-[280px]">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <span>4 Account Portals</span>
              <Link href="/login" className="underline text-[11px] text-white/80 hover:text-white">
                Login / Register
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => quickEnterRole("FARMER", "/farmer")}
                className="rounded-xl bg-white/10 px-3 py-2 text-left font-bold hover:bg-white/20 cursor-pointer"
              >
                🌱 Farmer
              </button>
              <button
                type="button"
                onClick={() => quickEnterRole("CONSUMER", "/market")}
                className="rounded-xl bg-white/10 px-3 py-2 text-left font-bold hover:bg-white/20 cursor-pointer"
              >
                🧺 Consumer
              </button>
              <button
                type="button"
                onClick={() => quickEnterRole("LOGISTICS", "/logistics")}
                className="rounded-xl bg-white/10 px-3 py-2 text-left font-bold hover:bg-white/20 cursor-pointer"
              >
                🚛 Logistics
              </button>
              <button
                type="button"
                onClick={() => quickEnterRole("ADMIN", "/supervisor")}
                className="rounded-xl bg-emerald-500 px-3 py-2 text-left font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                🛡️ Admin/Mod
              </button>
            </div>

            {snapshot.currentUser?.role === "ADMIN" ? (
              <div className="mt-1 flex gap-1.5 border-t border-white/10 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => advanceCycle()}
                  className="flex-1 flex items-center justify-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
                >
                  <span>Advance Cycle</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => resetCycle()}
                  className="flex items-center justify-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-emerald-100 hover:bg-white/20 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="mt-1 flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-emerald-100 hover:bg-white/20"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>
                  {snapshot.currentUser
                    ? `Signed in: ${snapshot.currentUser.name} (${snapshot.currentUser.role})`
                    : "Sign In or Create Account"}
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 24-Hour Cycle Strip */}
      <CycleBanner
        currentPhase={snapshot.cyclePhase}
        geminiConfigured={snapshot.geminiConfigured}
        geminiModel={snapshot.geminiModel}
        onSelectPhase={
          snapshot.currentUser?.role === "ADMIN"
            ? (phase) => advanceCycle(phase)
            : undefined
        }
        busy={busy}
      />

      {/* Sustainability Impact KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>FOOD WASTE PREVENTED</span>
            <Leaf className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {kpis.totalWastePreventedKg.toLocaleString()} kg
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {kpis.wastePreventionRatePct}% of {kpis.totalHarvestKg.toLocaleString()} kg evening intake rescued via fresh orders + regional processing.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
            <span>EXTRA FARMER INCOME</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            +Rs. {kpis.extraFarmerIncomeLkr.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Farmers retain ~{kpis.avgFarmerSharePct}% of consumer spend (vs ~28% traditional farmgate) while buyers save ~{kpis.avgConsumerSavingsPct}%.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-sky-700">
            <span>CO₂e EMISSIONS AVOIDED</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {kpis.co2AvoidedKg.toLocaleString()} kg
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Combined landfill methane avoided + deadhead truck emissions prevented across Sri Lanka routes.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-700">
            <span>BACKHAUL KM RECLAIMED</span>
            <Truck className="h-4 w-4" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900">
            {kpis.emptyLorryKmEliminated.toLocaleString()} km
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Empty return-leg commercial lorries matched at 12:00 AM cutoff for morning regional crate pickups.
          </p>
        </div>
      </section>

      {/* Network Map + 4 Portal Cards */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SriLankaNetworkMap
            regions={snapshot.regions}
            hubs={snapshot.hubs}
            lorries={snapshot.lorries}
            processingJobs={snapshot.processingJobs}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          <Link
            href="/farmer"
            className="group flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm hover:border-emerald-500 transition-all"
          >
            <div>
              <div className="mb-3 inline-flex rounded-xl bg-emerald-100 p-2.5 text-emerald-800">
                <Sprout className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                1. Farmer Intake &amp; Processing Copilot
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Before 8 PM, upload a harvest photo + Sinhala/Tamil/English note. Gemini Vision splits Grade-A fresh vs Grade-B processing and generates localized SOPs for chips, dried mango, and jams.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 group-hover:translate-x-1 transition-transform">
              Open Farmer Portal <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link
            href="/market"
            className="group flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm hover:border-emerald-500 transition-all"
          >
            <div>
              <div className="mb-3 inline-flex rounded-xl bg-amber-100 p-2.5 text-amber-800">
                <ShoppingBasket className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                2. Direct Flash &amp; Value-Added Market
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Order next-day fresh farm produce (8 PM–12 AM or Auto-Rescue standing orders) plus 24/7 farmer-made value-added goods with transparent price split bars.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-amber-700 group-hover:translate-x-1 transition-transform">
              Browse Fair Market <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link
            href="/logistics"
            className="group flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm hover:border-emerald-500 transition-all"
          >
            <div>
              <div className="mb-3 inline-flex rounded-xl bg-sky-100 p-2.5 text-sky-800">
                <Truck className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                3. Backhaul Lorry &amp; Hub Dispatch
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Register lorries returning empty from regional towns to Colombo, Kandy, or Galle. Claim matched morning crates and track District Hub packing before 6 PM.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sky-700 group-hover:translate-x-1 transition-transform">
              Open Fleet Manifest <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link
            href="/supervisor"
            className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950 p-5 text-white shadow-sm hover:border-emerald-400 transition-all"
          >
            <div>
              <div className="mb-3 inline-flex rounded-xl bg-emerald-500/20 p-2.5 text-emerald-300">
                <Cpu className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-bold text-white">
                4. VIKI Central AI Supervisor
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                Inspect real-time statistical demand forecasts, Responsible AI farmer floor-price guardrails, 12 AM reconciliation logic, and auditable Gemini reasoning logs.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-emerald-300 group-hover:translate-x-1 transition-transform">
              Launch Command Center <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
