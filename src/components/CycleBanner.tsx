"use client";

import { CyclePhase } from "@/lib/types";
import { Clock, CheckCircle2, Sparkles } from "lucide-react";

const PHASES: {
  key: CyclePhase;
  time: string;
  label: string;
  shortDesc: string;
}[] = [
  {
    key: "EVENING_INTAKE",
    time: "Before 8:00 PM",
    label: "Farmer Intake",
    shortDesc: "Photo + Voice grading",
  },
  {
    key: "PRICING_OPEN",
    time: "8:00 PM – 12:00 AM",
    label: "AI Pricing & Orders",
    shortDesc: "Stats forecast & flash market",
  },
  {
    key: "MIDNIGHT_RECONCILE",
    time: "12:00 AM Cutoff",
    label: "VIKI Reconcile",
    shortDesc: "Lorry match + surplus diversion",
  },
  {
    key: "MORNING_TRANSIT",
    time: "6:00 AM – 11:00 AM",
    label: "Backhaul & Process",
    shortDesc: "Pickup & chip/drying SOPs",
  },
  {
    key: "EVENING_DELIVERED",
    time: "Before 6:00 PM",
    label: "Hub Pack & Deliver",
    shortDesc: "< 24h SLA & impact logged",
  },
];

interface CycleBannerProps {
  currentPhase: CyclePhase;
  geminiConfigured: boolean;
  geminiModel: string;
  onSelectPhase?: (phase: CyclePhase) => void;
  busy?: boolean;
}

export function CycleBanner({
  currentPhase,
  geminiConfigured,
  geminiModel,
  onSelectPhase,
  busy = false,
}: CycleBannerProps) {
  const activeIdx = PHASES.findIndex((p) => p.key === currentPhase);

  return (
    <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-800">
          <Clock className="h-3.5 w-3.5" />
          <span>24-Hour Closed-Loop Operation Cycle</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              geminiConfigured
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {geminiConfigured
              ? `Gemini Live (${geminiModel})`
              : "Heuristic Sandbox (Add GEMINI_API_KEY in .env.local for live Gemini)"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {PHASES.map((phase, idx) => {
          const isCurrent = phase.key === currentPhase;
          const isDone = idx < activeIdx;

          return (
            <button
              key={phase.key}
              type="button"
              disabled={!onSelectPhase || busy}
              onClick={() => onSelectPhase?.(phase.key)}
              className={`group relative flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                isCurrent
                  ? "border-emerald-600 bg-emerald-50/90 ring-2 ring-emerald-500/20"
                  : isDone
                  ? "border-emerald-200 bg-emerald-50/30"
                  : "border-slate-200 bg-slate-50/60"
              } ${onSelectPhase ? "cursor-pointer hover:border-emerald-500" : "cursor-default"}`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wide ${
                    isCurrent
                      ? "text-emerald-700"
                      : isDone
                      ? "text-emerald-600"
                      : "text-slate-500"
                  }`}
                >
                  {phase.time}
                </span>
                {isDone && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                )}
                {isCurrent && (
                  <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
                )}
              </div>
              <div className="mt-1 text-xs font-bold text-slate-900">
                {phase.label}
              </div>
              <div className="text-[11px] text-slate-500 leading-snug">
                {phase.shortDesc}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
