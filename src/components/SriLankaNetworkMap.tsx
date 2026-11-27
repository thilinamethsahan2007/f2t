"use client";

import {
  BackhaulLorry,
  DistrictHub,
  ProcessingJob,
  RegionNode,
} from "@/lib/types";

interface SriLankaNetworkMapProps {
  regions: RegionNode[];
  hubs: DistrictHub[];
  lorries: BackhaulLorry[];
  processingJobs: ProcessingJob[];
}

export function SriLankaNetworkMap({
  regions,
  hubs,
  lorries,
  processingJobs,
}: SriLankaNetworkMapProps) {
  const activeSurplusByRegion = new Set(processingJobs.map((j) => j.region));

  return (
    <div className="relative flex flex-col items-center justify-center rounded-2xl border border-emerald-500/20 bg-slate-950 p-4 text-slate-100">
      <div className="mb-2 flex w-full items-center justify-between text-xs">
        <span className="font-semibold text-emerald-300">
          Sri Lanka Decentralized Supply &amp; Backhaul Mesh
        </span>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            Collection + Processing
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-sky-400" />
            District Hub
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 100 100"
        className="h-72 w-full max-w-[340px]"
        role="img"
        aria-label="Sri Lanka regional agricultural collection hubs and district logistics routes"
      >
        {/* Stylized Sri Lanka coastline silhouette */}
        <path
          d="M 38 6 C 46 6, 49 12, 54 18 C 60 25, 67 34, 72 44 C 78 55, 81 66, 75 76 C 68 85, 56 91, 44 93 C 33 93, 27 86, 25 76 C 23 64, 24 52, 26 40 C 28 28, 30 14, 38 6 Z"
          fill="#0d1f18"
          stroke="#10b981"
          strokeOpacity="0.35"
          strokeWidth="1.1"
        />

        {/* Lorry backhaul / transit routes */}
        {lorries.map((lorry) => {
          const origin = regions.find((r) => r.key === lorry.originRegion);
          const dest = hubs.find((h) => h.key === lorry.destinationHub);
          if (!origin || !dest) return null;

          const active = lorry.assignedLoadKg > 0;
          return (
            <line
              key={lorry.id}
              x1={origin.mapX}
              y1={origin.mapY}
              x2={dest.mapX}
              y2={dest.mapY}
              stroke={
                active
                  ? lorry.isBackhaul
                    ? "#34d399"
                    : "#fbbf24"
                  : "#475569"
              }
              strokeWidth={active ? "1.3" : "0.6"}
              strokeDasharray={active ? "2.2 1.4" : "1 1.5"}
              strokeOpacity={active ? 0.95 : 0.45}
            />
          );
        })}

        {/* District Distribution Hubs */}
        {hubs.map((hub) => (
          <g key={hub.key}>
            <circle
              cx={hub.mapX}
              cy={hub.mapY}
              r="3.2"
              fill="#38bdf8"
              stroke="#082f49"
              strokeWidth="0.9"
            />
            <text
              x={hub.mapX - 2}
              y={hub.mapY + 6.5}
              fontSize="3.4"
              fontWeight="700"
              fill="#bae6fd"
              textAnchor="middle"
            >
              {hub.key}
            </text>
          </g>
        ))}

        {/* Regional Collection + Processing Centers */}
        {regions.map((region) => {
          const hasSurplusJob = activeSurplusByRegion.has(region.key);
          return (
            <g key={region.key}>
              {hasSurplusJob && (
                <circle
                  cx={region.mapX}
                  cy={region.mapY}
                  r="4.8"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="0.7"
                  strokeOpacity="0.8"
                />
              )}
              <circle
                cx={region.mapX}
                cy={region.mapY}
                r="2.4"
                fill="#10b981"
                stroke="#022c22"
                strokeWidth="0.7"
              />
              <text
                x={region.mapX + 3.2}
                y={region.mapY + 1}
                fontSize="3.1"
                fontWeight="600"
                fill="#d1fae5"
              >
                {region.name}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap justify-center gap-3 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-emerald-400" />
          Backhaul Lorry Active
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full border border-amber-400" />
          Surplus Micro-Processing Active
        </span>
      </div>
    </div>
  );
}
