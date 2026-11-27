"use client";

import { useState } from "react";
import { computeStatisticalDemandAndPrice } from "@/lib/stats/demand-pricing";
import { resolveProduceProfile } from "@/lib/sri-lanka-data";
import { HarvestBatch } from "@/lib/types";

interface SupplyDemandChartProps {
  batches: HarvestBatch[];
  weatherAlertNote: string;
}

export function SupplyDemandChart({
  batches,
  weatherAlertNote,
}: SupplyDemandChartProps) {
  const uniqueItems = Array.from(
    new Map(batches.map((b) => [b.cropKey, b])).values()
  );

  const [selectedCropKey, setSelectedCropKey] = useState<string>(
    uniqueItems[0]?.cropKey ?? "banana_embul"
  );

  if (uniqueItems.length === 0) {
    return null;
  }

  const activeBatch =
    uniqueItems.find((b) => b.cropKey === selectedCropKey) ?? uniqueItems[0];

  const supplyByCrop: Record<string, { gradeA: number; gradeB: number }> = {};
  for (const b of batches) {
    const prev = supplyByCrop[b.cropKey] ?? { gradeA: 0, gradeB: 0 };
    supplyByCrop[b.cropKey] = {
      gradeA: prev.gradeA + b.gradeAKg,
      gradeB: prev.gradeB + b.gradeBKg,
    };
  }

  const activeProfile = resolveProduceProfile({
    cropKey: activeBatch.cropKey,
    cropLabel: activeBatch.cropLabel,
    category: activeBatch.category,
    unitLabel: activeBatch.unitLabel,
    farmerCostFloorLkr: activeBatch.aiAnalysis.estimatedFarmerCostFloorLkr,
    traditionalFarmgateLkr: activeBatch.traditionalFarmPrice,
    traditionalRetailLkr: activeBatch.traditionalRetailPrice,
    shelfLifeHours: activeBatch.shelfLifeHours,
    valueAddedProductName: activeBatch.aiAnalysis.suggestedValueAddedProduct,
    valueAddedUnitType: activeBatch.aiAnalysis.suggestedProcessingUnitType,
  });

  const activeSupplyA = supplyByCrop[activeBatch.cropKey]?.gradeA ?? activeBatch.gradeAKg;
  const activeForecast = computeStatisticalDemandAndPrice({
    cropKey: activeBatch.cropKey,
    profile: activeProfile,
    totalRegionalSupplyAKg: activeSupplyA,
    shelfLifeHours: activeBatch.shelfLifeHours,
    weatherAlertNote,
  });

  // Sample elasticity curve across saturation ratios 0.5x -> 1.9x
  const ratios = [0.5, 0.7, 0.9, 1.0, 1.2, 1.4, 1.6, 1.85];
  const curvePoints = ratios.map((r) => {
    const simSupply = Math.max(15, Math.round(activeForecast.predictedDemandKg * r));
    const sim = computeStatisticalDemandAndPrice({
      cropKey: activeBatch.cropKey,
      profile: activeProfile,
      totalRegionalSupplyAKg: simSupply,
      shelfLifeHours: activeBatch.shelfLifeHours,
      weatherAlertNote,
    });
    return { ratio: r, price: sim.fairCustomerPricePerKg };
  });

  const floorPrice = Math.ceil(activeProfile.farmerCostFloorLkr / 0.78);
  const capPrice = Math.floor(activeProfile.traditionalRetailLkr * 0.82);
  const minY = Math.max(10, Math.floor(floorPrice * 0.75));
  const maxY = Math.ceil(Math.max(capPrice * 1.15, activeProfile.traditionalRetailLkr * 0.92));

  const svgW = 360;
  const svgH = 190;
  const padL = 42;
  const padR = 14;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (ratio: number) =>
    padL + ((Math.min(1.9, Math.max(0.5, ratio)) - 0.5) / 1.4) * plotW;
  const toY = (price: number) =>
    padT + (1 - (Math.min(maxY, Math.max(minY, price)) - minY) / Math.max(1, maxY - minY)) * plotH;

  const polylinePoints = curvePoints
    .map((pt) => `${toX(pt.ratio).toFixed(1)},${toY(pt.price).toFixed(1)}`)
    .join(" ");

  const opX = toX(activeForecast.supplySaturationRatio);
  const opY = toY(activeForecast.fairCustomerPricePerKg);
  const floorY = toY(floorPrice);
  const capY = toY(capPrice);

  const maxBarScale = Math.max(
    ...uniqueItems.map((b) => {
      const sup = supplyByCrop[b.cropKey] ?? { gradeA: b.gradeAKg, gradeB: b.gradeBKg };
      return Math.max(sup.gradeA + sup.gradeB, b.predictedDemandKg, 100);
    })
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Chart 1: Supply vs Demand Comparison */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm lg:col-span-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Regional Supply vs. Forecast Demand
            </h3>
            <p className="text-[11px] text-slate-500">
              Click any item to inspect its price-elasticity curve &amp; floor guardrails
            </p>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-semibold">
            <span className="flex items-center gap-1 text-emerald-700">
              <span className="inline-block h-2 w-2 rounded-sm bg-emerald-600" />
              Grade A
            </span>
            <span className="flex items-center gap-1 text-amber-700">
              <span className="inline-block h-2 w-2 rounded-sm bg-amber-500" />
              Grade B
            </span>
            <span className="flex items-center gap-1 text-sky-700">
              <span className="inline-block h-2 w-2 rounded-sm bg-sky-500" />
              Forecast Demand
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {uniqueItems.map((item) => {
            const sup = supplyByCrop[item.cropKey] ?? {
              gradeA: item.gradeAKg,
              gradeB: item.gradeBKg,
            };
            const totalSup = sup.gradeA + sup.gradeB;
            const gradeAPct = Math.round((sup.gradeA / maxBarScale) * 100);
            const gradeBPct = Math.round((sup.gradeB / maxBarScale) * 100);
            const demandPct = Math.round((item.predictedDemandKg / maxBarScale) * 100);
            const selected = item.cropKey === activeBatch.cropKey;

            return (
              <button
                key={item.cropKey}
                type="button"
                onClick={() => setSelectedCropKey(item.cropKey)}
                className={`w-full rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                  selected
                    ? "border-emerald-600 bg-emerald-50/60"
                    : "border-slate-200 hover:border-emerald-300"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>
                    {item.cropLabel}{" "}
                    <span className="font-normal text-[10px] text-slate-500">
                      ({item.unitLabel})
                    </span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-600">
                    Supply {totalSup} vs Demand {item.predictedDemandKg}
                  </span>
                </div>

                {/* Stacked Supply Bar */}
                <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="bg-emerald-600"
                    style={{ width: `${gradeAPct}%` }}
                  />
                  <div
                    className="bg-amber-500"
                    style={{ width: `${gradeBPct}%` }}
                  />
                </div>
                {/* Demand Bar */}
                <div className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="bg-sky-500"
                    style={{ width: `${demandPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart 2: Price Elasticity & Responsible AI Guardrail Curve */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm lg:col-span-6">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Statistical Price Elasticity Curve: {activeBatch.cropLabel}
            </h3>
            <p className="text-[11px] text-slate-500">
              Elastic clearing clamped inside Producer Floor (Rs. {floorPrice}) &amp; Fair Cap (Rs. {capPrice})
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            Now: Rs. {activeForecast.fairCustomerPricePerKg}/{activeBatch.unitLabel}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-52"
          role="img"
          aria-label="Statistical price elasticity and guardrail chart"
        >
          {/* Safe Guardrail Band */}
          <rect
            x={padL}
            y={capY}
            width={plotW}
            height={Math.max(4, floorY - capY)}
            fill="#10b981"
            fillOpacity="0.08"
          />

          {/* Axes */}
          <line
            x1={padL}
            y1={padT}
            x2={padL}
            y2={svgH - padB}
            stroke="#cbd5e1"
            strokeWidth="1"
          />
          <line
            x1={padL}
            y1={svgH - padB}
            x2={svgW - padR}
            y2={svgH - padB}
            stroke="#cbd5e1"
            strokeWidth="1"
          />

          {/* Consumer Fair Cap Line */}
          <line
            x1={padL}
            y1={capY}
            x2={svgW - padR}
            y2={capY}
            stroke="#0284c7"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <text x={padL + 4} y={capY - 3} fontSize="8" fill="#0369a1" fontWeight="600">
            Fair Cap Rs.{capPrice}
          </text>

          {/* Farmer Cost Floor Line */}
          <line
            x1={padL}
            y1={floorY}
            x2={svgW - padR}
            y2={floorY}
            stroke="#d97706"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
          <text x={padL + 4} y={floorY - 3} fontSize="8" fill="#b45309" fontWeight="600">
            Farmer Floor Rs.{floorPrice} (78% = Rs.{activeProfile.farmerCostFloorLkr})
          </text>

          {/* Elasticity Curve */}
          <polyline
            fill="none"
            stroke="#047857"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />

          {/* Operating Point */}
          <circle
            cx={opX}
            cy={opY}
            r="5"
            fill="#059669"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <text
            x={Math.min(svgW - 65, opX + 7)}
            y={Math.max(padT + 10, opY - 6)}
            fontSize="8.5"
            fontWeight="700"
            fill="#064e3b"
          >
            {activeForecast.supplySaturationRatio}x · Rs.{activeForecast.fairCustomerPricePerKg}
          </text>

          {/* X-axis labels */}
          <text x={padL} y={svgH - 12} fontSize="8" fill="#64748b">
            0.5x Scarcity
          </text>
          <text x={toX(1.0)} y={svgH - 12} fontSize="8" fill="#64748b" textAnchor="middle">
            1.0x Balanced
          </text>
          <text x={svgW - padR} y={svgH - 12} fontSize="8" fill="#64748b" textAnchor="end">
            1.9x Surplus Glut
          </text>
        </svg>
      </div>
    </div>
  );
}
