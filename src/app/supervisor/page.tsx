"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  Ban,
  Bot,
  CheckCircle2,
  CloudRain,
  Cpu,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wrench,
} from "lucide-react";
import { CycleBanner } from "@/components/CycleBanner";
import { RoleGate } from "@/components/RoleGate";
import { SriLankaNetworkMap } from "@/components/SriLankaNetworkMap";
import { SupplyDemandChart } from "@/components/SupplyDemandChart";
import { resolveProduceProfile } from "@/lib/sri-lanka-data";
import { computeStatisticalDemandAndPrice } from "@/lib/stats/demand-pricing";
import { useF2TState } from "@/lib/use-f2t-state";
import { UserAccount } from "@/lib/types";

interface VikiToolTrace {
  toolName: string;
  args: Record<string, unknown>;
  resultPreview: string;
}

const SAMPLE_QUESTIONS = [
  "Which crop or region has the highest surplus risk tonight?",
  "Simulate a 40% Embul banana glut during heavy monsoon rain.",
  "Which empty return-leg backhaul lorries can carry Colombo cargo?",
];

export default function SupervisorPage() {
  const {
    snapshot,
    setSnapshot,
    loading,
    busy,
    setBusy,
    error,
    setError,
    refresh,
    advanceCycle,
    resetCycle,
  } = useF2TState();

  const [weatherInput, setWeatherInput] = useState("");
  const [questionInput, setQuestionInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [vikiResponse, setVikiResponse] = useState<{
    question: string;
    answer: string;
    toolsInvoked: VikiToolTrace[];
    usedGemini: boolean;
  } | null>(null);

  const isAdmin = snapshot?.currentUser?.role === "ADMIN";

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    fetch("/api/admin/users", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.users) setUsers(data.users);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin]);

  if (loading || !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-600">
        Booting VIKI AI Supervisor Console...
      </div>
    );
  }

  const moderateAdminAction = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Moderation failed");
      if (data.users) setUsers(data.users);
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Moderation error");
    } finally {
      setBusy(false);
    }
  };

  const applyWeatherAndReprice = async (note: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/supervisor/advance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetPhase: "PRICING_OPEN",
          weatherAlertNote: note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update forecast");
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  const handleAskViki = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setAsking(true);
    setError(null);
    try {
      const res = await fetch("/api/supervisor/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "VIKI query failed");
      setVikiResponse({
        question: clean,
        answer: data.answer,
        toolsInvoked: data.toolsInvoked ?? [],
        usedGemini: Boolean(data.usedGemini),
      });
      if (data.snapshot) setSnapshot(data.snapshot);
      setQuestionInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "VIKI query error");
    } finally {
      setAsking(false);
    }
  };

  const onAskSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleAskViki(questionInput);
  };

  const supplyByCrop: Record<string, number> = {};
  for (const b of snapshot.batches) {
    supplyByCrop[b.cropKey] = (supplyByCrop[b.cropKey] ?? 0) + b.gradeAKg;
  }

  const statRows = Object.entries(supplyByCrop).map(([cropKey, supplyKg]) => {
    const sampleBatch = snapshot.batches.find((b) => b.cropKey === cropKey);
    const profile = sampleBatch
      ? resolveProduceProfile({
          cropKey: sampleBatch.cropKey,
          cropLabel: sampleBatch.cropLabel,
          category: sampleBatch.category,
          unitLabel: sampleBatch.unitLabel,
          farmerCostFloorLkr: sampleBatch.aiAnalysis.estimatedFarmerCostFloorLkr,
          traditionalFarmgateLkr: sampleBatch.traditionalFarmPrice,
          traditionalRetailLkr: sampleBatch.traditionalRetailPrice,
          shelfLifeHours: sampleBatch.shelfLifeHours,
          valueAddedProductName: sampleBatch.aiAnalysis.suggestedValueAddedProduct,
          valueAddedUnitType: sampleBatch.aiAnalysis.suggestedProcessingUnitType,
        })
      : undefined;
    const forecast = computeStatisticalDemandAndPrice({
      cropKey,
      profile,
      totalRegionalSupplyAKg: supplyKg,
      shelfLifeHours: sampleBatch?.shelfLifeHours ?? 56,
      weatherAlertNote: snapshot.weatherAlertNote,
    });
    return {
      cropLabel: sampleBatch?.cropLabel ?? cropKey,
      unitLabel: sampleBatch?.unitLabel ?? "kg",
      supplyKg,
      forecast,
    };
  });

  return (
    <RoleGate
      currentUser={snapshot.currentUser}
      allowedRoles={["ADMIN"]}
      portalTitle="Admin, Moderator & VIKI Console"
      onAuthUpdated={refresh}
    >
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <CycleBanner
        currentPhase={snapshot.cyclePhase}
        geminiConfigured={snapshot.geminiConfigured}
        geminiModel={snapshot.geminiModel}
        onSelectPhase={(phase) => advanceCycle(phase)}
        busy={busy}
      />

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* VIKI Executive Command Header */}
      <section className="rounded-3xl border border-emerald-500/25 bg-slate-950 p-6 text-slate-100 shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/30">
              <Cpu className="h-3.5 w-3.5" />
              <span>VIKI-AGRI · CENTRAL AUTONOMOUS SUPERVISOR</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Explainable AI Supervision &amp; 24-Hour Orchestration
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Every harvest photo, statistical elasticity forecast, midnight backhaul lorry match, and surplus processing diversion is governed by deterministic guardrails and audited by Gemini AI tool-calling.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => advanceCycle()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
            >
              <span>Advance Next Cycle Phase</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => resetCycle()}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reset Cycle</span>
            </button>
          </div>
        </div>

        {/* Interactive Ask VIKI Tool-Calling Console */}
        <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-950/35 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Bot className="h-4 w-4" />
              <span>Ask VIKI (Live Gemini Function Calling over SQLite &amp; Stats Engine)</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_QUESTIONS.map((sq) => (
              <button
                key={sq}
                type="button"
                disabled={asking}
                onClick={() => handleAskViki(sq)}
                className="rounded-lg border border-emerald-500/30 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
              >
                {sq}
              </button>
            ))}
          </div>

          <form onSubmit={onAskSubmit} className="flex gap-2">
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder="Ask VIKI about surplus risk, backhaul lorries, or simulate a supply/weather shock..."
              className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={asking || !questionInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{asking ? "Thinking..." : "Ask VIKI"}</span>
            </button>
          </form>

          {vikiResponse && (
            <div className="rounded-xl border border-emerald-400/30 bg-slate-900/90 p-3.5 text-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-emerald-300">
                  Q: {vikiResponse.question}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    vikiResponse.usedGemini
                      ? "bg-sky-500/20 text-sky-300"
                      : "bg-slate-700 text-slate-300"
                  }`}
                >
                  {vikiResponse.usedGemini
                    ? "Gemini Tool-Calling Live"
                    : "Deterministic Tools"}
                </span>
              </div>
              <p className="text-slate-100 leading-relaxed whitespace-pre-line">
                {vikiResponse.answer}
              </p>
              {vikiResponse.toolsInvoked.length > 0 && (
                <div className="border-t border-white/10 pt-2">
                  <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Wrench className="h-3 w-3" />
                    <span>Tools Invoked by VIKI</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {vikiResponse.toolsInvoked.map((t, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-white/5 px-2 py-1 text-[11px] font-mono text-emerald-300 border border-white/10"
                      >
                        {t.toolName} → {t.resultPreview}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Weather / Demand Shock Simulator */}
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs">
            <CloudRain className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            <div>
              <span className="font-bold text-sky-300">
                Active Market / Weather Condition:{" "}
              </span>
              <span className="text-slate-200">{snapshot.weatherAlertNote}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={weatherInput}
              onChange={(e) => setWeatherInput(e.target.value)}
              placeholder="e.g. Heavy Monsoon rain or Poya Festival"
              className="rounded-xl border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                applyWeatherAndReprice(
                  weatherInput ||
                    "Heavy Monsoon flood alert in Western Province; divert excess ripe produce to drying"
                )
              }
              className="rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-60 cursor-pointer"
            >
              Simulate Shock &amp; Re-Price
            </button>
          </div>
        </div>
      </section>

      {/* Visual Supply/Demand & Price Elasticity Charts */}
      <SupplyDemandChart
        batches={snapshot.batches}
        weatherAlertNote={snapshot.weatherAlertNote}
      />

      {/* Map + Statistical Pricing & Guardrail Table */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SriLankaNetworkMap
            regions={snapshot.regions}
            hubs={snapshot.hubs}
            lorries={snapshot.lorries}
            processingJobs={snapshot.processingJobs}
          />
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-emerald-700" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Statistical Demand Forecast &amp; Responsible AI Guardrails
                </h2>
                <p className="text-xs text-slate-500">
                  Elastic clearing model paired with Farmer Cost-Floor &amp; Consumer Fair-Cap bounds.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Supply (A)</th>
                  <th className="py-2 pr-3">Forecast Demand</th>
                  <th className="py-2 pr-3">Fair Price</th>
                  <th className="py-2 pr-3">Farmer Floor</th>
                  <th className="py-2 pr-3">VA Uplift</th>
                  <th className="py-2">Guardrail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {statRows.map(({ cropLabel, unitLabel, supplyKg, forecast }) => (
                  <tr key={forecast.cropKey}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">
                      {cropLabel}
                    </td>
                    <td className="py-2.5 pr-3">
                      {supplyKg} {unitLabel}
                    </td>
                    <td className="py-2.5 pr-3">
                      <strong>
                        {forecast.predictedDemandKg} {unitLabel}
                      </strong>{" "}
                      <span className="text-[10px] text-slate-500">
                        ({forecast.supplySaturationRatio}x)
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-emerald-700">
                      Rs. {forecast.fairCustomerPricePerKg}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-700">
                      Rs. {forecast.farmerPayoutPerKg}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-amber-700">
                      +{forecast.processingYieldBenchmark.upliftVsTraditionalFarmgatePct}%
                    </td>
                    <td className="py-2.5">
                      {forecast.guardrailTriggered === "NONE" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <ShieldCheck className="h-3 w-3" /> In Band
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          <ShieldAlert className="h-3 w-3" />{" "}
                          {forecast.guardrailTriggered}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-900 border border-emerald-200">
            <strong>Responsible AI Safeguard:</strong> Unlike an unaligned central AI, VIKI enforces deterministic lower/upper pricing limits—guaranteeing producers earn 78% of final clearing price and never drop below local production cost, while automatically converting surplus to shelf-stable value-added goods at 12:00 AM.
          </div>
        </div>
      </section>

      {/* Admin & Moderator: Account Verification & Batch Moderation */}
      <section className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Admin &amp; Moderator Console — 4-Role Accounts &amp; Batch Review
              </h2>
              <p className="text-xs text-slate-500">
                Verify Farmers &amp; Logistics partners, suspend flagged accounts, or moderate incorrect harvest listings.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {users.length} Registered Accounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Region / Hub</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Moderator Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3 font-bold text-slate-900">{u.name}</td>
                  <td className="py-2.5 pr-3 font-mono text-slate-600">{u.email}</td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{u.regionOrHub}</td>
                  <td className="py-2.5 pr-3">
                    <div className="flex flex-wrap gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          u.verified
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {u.verified ? "Verified" : "Unverified"}
                      </span>
                      {!u.active && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                          Suspended
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          moderateAdminAction({
                            action: "TOGGLE_VERIFY",
                            userId: u.id,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-600 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3 text-emerald-700" />
                        {u.verified ? "Unverify" : "Verify"}
                      </button>
                      {u.id !== snapshot.currentUser?.id && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            moderateAdminAction({
                              action: "TOGGLE_ACTIVE",
                              userId: u.id,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Ban className="h-3 w-3" />
                          {u.active ? "Suspend" : "Reactivate"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Batch Moderation Bar */}
        <div className="border-t border-slate-100 pt-3">
          <div className="text-xs font-bold text-slate-700 mb-2">
            Moderate Active Harvest Batches ({snapshot.batches.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {snapshot.batches.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-slate-800">
                  {b.cropLabel} ({b.totalKg} {b.unitLabel} · {b.farmerName})
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    moderateAdminAction({
                      action: "REMOVE_BATCH",
                      batchId: b.id,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 hover:bg-rose-200 cursor-pointer"
                  title="Remove flagged batch"
                >
                  <Trash2 className="h-3 w-3" /> Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Auditable VIKI Decision Log */}
      <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-slate-100 shadow-lg">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-bold text-white">
              Auditable VIKI Decision &amp; Telemetry Log ({snapshot.aiLogs.length})
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Every node action persisted in SQLite
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {snapshot.aiLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    {log.category}
                  </span>
                  <span className="font-bold text-white text-sm">
                    {log.title}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      log.usedGemini
                        ? "bg-sky-500/20 text-sky-300"
                        : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    {log.usedGemini ? "Gemini AI Reasoned" : "Deterministic Engine"}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {log.phase}
                  </span>
                </div>
              </div>
              <p className="mt-2 leading-relaxed text-slate-300">
                {log.reasoning}
              </p>
              <div className="mt-2 text-[11px] font-mono text-emerald-300/90">
                {log.metricsSummary}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
    </RoleGate>
  );
}
