import {
  appendAiLog,
  getBatches,
  getLorries,
  getMeta,
  getOrders,
  getProcessingJobs,
  getSystemSnapshot,
  getValueAddedProducts,
  saveBatch,
  saveLorry,
  saveOrder,
  saveProcessingJob,
  saveValueAddedProduct,
  setMeta,
} from "@/db/database";
import { generateContentResilient, getGeminiClient } from "@/lib/ai/gemini";
import { runMidnightReconciliation } from "@/lib/logistics/reconcile";
import { computeStatisticalDemandAndPrice } from "@/lib/stats/demand-pricing";
import { buildLastMileDelivery, resolveProduceProfile } from "@/lib/sri-lanka-data";
import { CyclePhase, F2TSystemSnapshot } from "@/lib/types";

const PHASE_ORDER: CyclePhase[] = [
  "EVENING_INTAKE",
  "PRICING_OPEN",
  "MIDNIGHT_RECONCILE",
  "MORNING_TRANSIT",
  "EVENING_DELIVERED",
];

async function narrateSupervisorDecision(
  phase: CyclePhase,
  factsSummary: string,
  fallbackNarrative: string
): Promise<{ text: string; usedGemini: boolean }> {
  const ai = getGeminiClient();
  if (!ai) {
    return { text: fallbackNarrative, usedGemini: false };
  }

  try {
    const { response } = await generateContentResilient(ai, {
      contents: `You are VIKI-Agri, the central AI logistics & sustainability supervisor for F2T Sri Lanka (Farm-to-Table & Transformation) covering fruits, vegetables, and livestock/dairy.
We just executed phase "${phase}".
Deterministic system metrics & outcomes:
${factsSummary}

Write a crisp 2-3 sentence executive supervision log explaining the autonomous decisions made, why producer income & food waste prevention are safeguarded, and any cold-chain or processing watch-out. Do not invent numbers outside the provided facts.`,
    });

    const text = response.text?.trim();
    if (text) return { text, usedGemini: true };
    return { text: fallbackNarrative, usedGemini: false };
  } catch (err) {
    console.error("Gemini supervisor narration fallback:", err);
    return { text: fallbackNarrative, usedGemini: false };
  }
}

export async function advanceSystemCycle(
  requestedPhase?: CyclePhase
): Promise<F2TSystemSnapshot> {
  const currentPhase = getMeta("cycle_phase", "PRICING_OPEN") as CyclePhase;
  const currentIndex = PHASE_ORDER.indexOf(currentPhase);
  const nextPhase =
    requestedPhase ??
    PHASE_ORDER[Math.min(PHASE_ORDER.length - 1, currentIndex + 1)];

  const weatherAlertNote = getMeta("weather_alert_note", "");
  const batches = getBatches();
  const lorries = getLorries();
  const orders = getOrders();
  const jobs = getProcessingJobs();

  if (nextPhase === "PRICING_OPEN") {
    const supplyByCrop: Record<string, number> = {};
    for (const b of batches) {
      supplyByCrop[b.cropKey] = (supplyByCrop[b.cropKey] ?? 0) + b.gradeAKg;
    }

    let guardrailsTriggered = 0;
    for (const batch of batches) {
      const profile = resolveProduceProfile({
        cropKey: batch.cropKey,
        cropLabel: batch.cropLabel,
        category: batch.category,
        unitLabel: batch.unitLabel,
        farmerCostFloorLkr: batch.aiAnalysis.estimatedFarmerCostFloorLkr,
        traditionalFarmgateLkr: batch.traditionalFarmPrice,
        traditionalRetailLkr: batch.traditionalRetailPrice,
        shelfLifeHours: batch.shelfLifeHours,
        valueAddedProductName: batch.aiAnalysis.suggestedValueAddedProduct,
        valueAddedUnitType: batch.aiAnalysis.suggestedProcessingUnitType,
      });

      const stats = computeStatisticalDemandAndPrice({
        cropKey: batch.cropKey,
        profile,
        totalRegionalSupplyAKg: supplyByCrop[batch.cropKey] ?? batch.gradeAKg,
        shelfLifeHours: batch.shelfLifeHours,
        weatherAlertNote,
      });
      if (stats.guardrailTriggered !== "NONE") guardrailsTriggered += 1;

      batch.predictedDemandKg = stats.predictedDemandKg;
      batch.fairPricePerKg = stats.fairCustomerPricePerKg;
      batch.farmerPayoutPerKg = stats.farmerPayoutPerKg;
      if (batch.status === "UPLOADED") {
        batch.status = "PRICED";
      }
      saveBatch(batch);
    }

    const autoRescue = getMeta("auto_rescue_enabled", "true") === "true";
    let autoMatchedKg = 0;
    if (autoRescue) {
      for (const batch of batches) {
        if (batch.orderedKg === 0 && batch.gradeAKg >= 25) {
          const rescueQty = Math.round(batch.gradeAKg * 0.45);
          batch.orderedKg = rescueQty;
          saveBatch(batch);
          const profile = resolveProduceProfile({
            cropKey: batch.cropKey,
            cropLabel: batch.cropLabel,
            category: batch.category,
            unitLabel: batch.unitLabel,
          });
          saveOrder({
            id: `ord-auto-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            trackingCode: `F2T-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
            customerName: "F2T Auto-Rescue Standing Pool",
            districtHub: batch.assignedHub,
            orderType: "AUTO_RESCUE",
            itemId: batch.id,
            itemName: `${batch.cropLabel} (Fresh Direct)`,
            quantity: rescueQty,
            unitLabel: batch.unitLabel,
            unitPriceLkr: batch.fairPricePerKg,
            totalLkr: rescueQty * batch.fairPricePerKg,
            farmerShareLkr: rescueQty * batch.farmerPayoutPerKg,
            traditionalRetailLkr: rescueQty * batch.traditionalRetailPrice,
            co2SavedKg: Number((rescueQty * profile.co2KgPerFreshKg).toFixed(1)),
            assignedLorryId: null,
            assignedLorryPlate: null,
            etaWindow: "Tomorrow 3:00 PM – 5:30 PM (< 6 PM SLA)",
            latestNotification: `Auto-Rescue match confirmed for ${batch.cropLabel}. Scheduled for morning pickup.`,
            lastMile: buildLastMileDelivery(batch.assignedHub, Math.floor(Math.random() * 3)),
            status: "CONFIRMED",
            trackingEvents: [
              {
                timestamp: new Date().toISOString(),
                stage: "CONFIRMED",
                location: `${batch.assignedHub} Auto-Rescue Pool`,
                note: "Auto-matched at 8:05 PM; awaiting 12:00 AM backhaul dispatch",
                actor: "VIKI-Agri",
              },
            ],
            createdAt: new Date().toISOString(),
          });
          autoMatchedKg += rescueQty;
        }
      }
    }

    const facts = `Batches priced: ${batches.length}, Guardrails triggered: ${guardrailsTriggered}, Auto-rescue pre-orders allocated: ${autoMatchedKg} units, Weather context: ${weatherAlertNote}`;
    const narration = await narrateSupervisorDecision(
      "PRICING_OPEN",
      facts,
      `Statistical demand & elasticity model locked tonight's fair prices across ${batches.length} produce & livestock batches (${guardrailsTriggered} Responsible AI price-floor guardrails active). Customer Flash Market is open until 12:00 AM.`
    );

    appendAiLog({
      id: `log-${Date.now()}`,
      phase: "PRICING_OPEN",
      category: "STATS_PRICING",
      title: "8:00 PM Statistical Demand Forecast & Fair Market Opened",
      reasoning: narration.text,
      metricsSummary: facts,
      usedGemini: narration.usedGemini,
      createdAt: new Date().toISOString(),
    });
  } else if (nextPhase === "MIDNIGHT_RECONCILE") {
    const result = runMidnightReconciliation(batches, lorries, jobs);

    for (const b of result.updatedBatches) saveBatch(b);
    for (const l of result.updatedLorries) saveLorry(l);
    for (const j of result.newProcessingJobs) saveProcessingJob(j);

    // Link fresh orders to their matched backhaul lorry & add tracking milestone
    const nowIso = new Date().toISOString();
    for (const order of orders) {
      const batch = result.updatedBatches.find((b) => b.id === order.itemId);
      const lorry = batch?.assignedLorryId
        ? result.updatedLorries.find((l) => l.id === batch.assignedLorryId)
        : undefined;
      if (lorry) {
        order.assignedLorryId = lorry.id;
        order.assignedLorryPlate = lorry.plateNumber;
        order.latestNotification = `Dispatch scheduled: Backhaul Lorry ${lorry.plateNumber} picks up from ${lorry.originRegion} at ${lorry.departureWindow}.`;
        order.trackingEvents = [
          ...(order.trackingEvents ?? []),
          {
            timestamp: nowIso,
            stage: "DISPATCH_LOCKED",
            location: `${lorry.originRegion} → ${lorry.destinationHub}`,
            note: `Assigned to ${lorry.isBackhaul ? "Backhaul" : "Dedicated"} Lorry ${lorry.plateNumber} (${lorry.driverName}), departs ${lorry.departureWindow}`,
            actor: "VIKI Midnight Reconcile",
          },
        ];
        saveOrder(order);
      }
    }

    const facts = `Fresh matched for delivery: ${result.totalFreshAllocatedKg} units | Surplus diverted to micro-processing: ${result.totalSurplusDivertedKg} units | Empty return-leg backhaul lorries matched: ${result.backhaulTripsMatched} | CO2 avoided from backhaul: ${result.co2AvoidedFromBackhaulKg}kg`;
    const narration = await narrateSupervisorDecision(
      "MIDNIGHT_RECONCILE",
      `${facts}\nDetails:\n${result.summaryBullets.slice(0, 6).join("\n")}`,
      `12:00 AM Midnight Cutoff Executed: ${result.totalFreshAllocatedKg} units allocated to backhaul & chilled morning lorries (${result.co2AvoidedFromBackhaulKg}kg transport CO₂ saved). Remaining ${result.totalSurplusDivertedKg} units automatically diverted to regional farmer/dairy processing units—0 waste.`
    );

    appendAiLog({
      id: `log-${Date.now()}`,
      phase: "MIDNIGHT_RECONCILE",
      category: "SURPLUS_DIVERSION",
      title: "12:00 AM Reconciliation: Backhaul Lorries & Surplus Processing Locked",
      reasoning: narration.text,
      metricsSummary: facts,
      usedGemini: narration.usedGemini,
      createdAt: new Date().toISOString(),
    });
  } else if (nextPhase === "MORNING_TRANSIT") {
    if (lorries.every((l) => l.status === "AVAILABLE")) {
      const recon = runMidnightReconciliation(batches, lorries, jobs);
      for (const b of recon.updatedBatches) saveBatch(b);
      for (const l of recon.updatedLorries) saveLorry(l);
      for (const j of recon.newProcessingJobs) saveProcessingJob(j);
    }

    const latestBatches = getBatches();
    const latestLorries = getLorries();
    const latestJobs = getProcessingJobs();

    let inTransitCount = 0;
    const nowIso = new Date().toISOString();
    for (const l of latestLorries) {
      if (l.assignedLoadKg > 0) {
        l.status = "IN_TRANSIT";
        l.routeProgressPct = 62;
        l.currentCheckpoint = `En route ${l.originRegion} → ${l.destinationHub} Hub (Highway GPS Ping)`;
        l.checkpoints = [
          ...(l.checkpoints ?? []),
          {
            timestamp: nowIso,
            stage: "IN_TRANSIT",
            location: `${l.originRegion}–${l.destinationHub} Corridor`,
            note: `Loaded ${l.assignedLoadKg}kg QR crates at collection point; on highway toward ${l.destinationHub} Hub`,
            actor: l.driverName,
          },
        ];
        saveLorry(l);
        inTransitCount += 1;
      }
    }
    for (const o of orders) {
      if (o.status === "CONFIRMED") {
        const linkedBatch = latestBatches.find((b) => b.id === o.itemId);
        o.status = "IN_TRANSIT_TO_HUB";
        o.latestNotification = `Picked up from Farmer${linkedBatch ? ` (${linkedBatch.farmerName}, ${linkedBatch.region})` : ""}! Lorry ${o.assignedLorryPlate || "fleet"} has departed for ${o.districtHub} District Hub.`;
        o.trackingEvents = [
          ...(o.trackingEvents ?? []),
          {
            timestamp: nowIso,
            stage: "PICKED_FROM_FARMER",
            location: o.assignedLorryPlate
              ? `Onboard Lorry ${o.assignedLorryPlate}`
              : `${o.districtHub} Inbound`,
            note: o.latestNotification,
            actor: "Fleet Telemetry",
          },
        ];
        saveOrder(o);
      }
    }
    for (const b of latestBatches) {
      if (b.status === "ALLOCATED_FRESH") {
        b.status = "IN_TRANSIT";
        saveBatch(b);
      }
    }
    for (const j of latestJobs) {
      if (j.status === "QUEUED") {
        j.status = "IN_PROGRESS";
        saveProcessingJob(j);
      }
    }

    const facts = `Active lorries in transit: ${inTransitCount}, Micro-processing units active: ${latestJobs.length}`;
    const narration = await narrateSupervisorDecision(
      "MORNING_TRANSIT",
      facts,
      `Morning collection completed across regional pickup points. ${inTransitCount} lorries (prioritizing empty return-leg backhauls & chilled bodies) are hauling QR-sealed fresh crates to District Hubs while ${latestJobs.length} regional processing sheds convert surplus into chips, curd, dried fruit & jams.`
    );

    appendAiLog({
      id: `log-${Date.now()}`,
      phase: "MORNING_TRANSIT",
      category: "BACKHAUL_MATCH",
      title: "07:30 AM Collection Complete — Backhaul Fleet & Processing Active",
      reasoning: narration.text,
      metricsSummary: facts,
      usedGemini: narration.usedGemini,
      createdAt: new Date().toISOString(),
    });
  } else if (nextPhase === "EVENING_DELIVERED") {
    const latestBatches = getBatches();
    const latestLorries = getLorries();
    const latestJobs = getProcessingJobs();
    const vaProducts = getValueAddedProducts();

    const nowIso = new Date().toISOString();
    for (const l of latestLorries) {
      if (l.assignedLoadKg > 0) {
        l.status = "ARRIVED_HUB";
        l.routeProgressPct = 100;
        l.currentCheckpoint = `Unloaded at ${l.destinationHub} District Hub Dock`;
        l.checkpoints = [
          ...(l.checkpoints ?? []),
          {
            timestamp: nowIso,
            stage: "ARRIVED_HUB",
            location: `${l.destinationHub} District Hub`,
            note: `All ${l.assignedLoadKg}kg cargo verified and handed to hub packing team`,
            actor: l.driverName,
          },
        ];
        saveLorry(l);
      }
    }
    for (const b of latestBatches) {
      b.status = "COMPLETED";
      saveBatch(b);
    }
    for (const o of orders) {
      if (o.status !== "DELIVERED") {
        o.status = "DELIVERED";
        o.latestNotification = `Delivered! Your ${o.itemName} order arrived before the 6:00 PM SLA.`;
        if (o.lastMile) {
          o.lastMile = {
            ...o.lastMile,
            currentLat: o.lastMile.customerLat,
            currentLng: o.lastMile.customerLng,
            progressPct: 100,
            distanceRemainingKm: 0,
            etaMinutes: 0,
          };
        }
        o.trackingEvents = [
          ...(o.trackingEvents ?? []),
          {
            timestamp: nowIso,
            stage: "DELIVERED",
            location: o.lastMile?.customerAddress || `${o.districtHub} Customer Drop-off`,
            note: "Delivered cleanly before 6:00 PM SLA (< 24h farm-to-table)",
            actor: `${o.districtHub} Hub Courier`,
          },
        ];
        saveOrder(o);
      }
    }
    for (const j of latestJobs) {
      if (j.status !== "QC_VERIFIED") {
        j.status = "QC_VERIFIED";
        j.qcScore = j.qcScore ?? 95;
        j.qcNotes =
          j.qcNotes ??
          "Automated hub arrival & packaging hygiene verified. Stocked onto F2T 24/7 Value-Added Store.";
        saveProcessingJob(j);

        const matchingVa = vaProducts.find(
          (p) => p.name === j.targetProductName || p.region === j.region
        );
        if (matchingVa) {
          const addedPacks = Math.max(5, Math.round(j.expectedOutputKg * 6));
          matchingVa.stockPacks += addedPacks;
          saveValueAddedProduct(matchingVa);
        }
      }
    }

    const facts = `All fresh orders delivered before 6:00 PM SLA. Value-added batches QC-verified and stocked (${latestJobs.length} batches).`;
    const narration = await narrateSupervisorDecision(
      "EVENING_DELIVERED",
      facts,
      `5:45 PM Cycle Complete: All District Hubs packed and delivered fresh direct produce & dairy under the 6:00 PM SLA. Regional processing hubs passed QC and stocked fresh chips, curd, dried mango, and chutneys into the 24/7 market.`
    );

    appendAiLog({
      id: `log-${Date.now()}`,
      phase: "EVENING_DELIVERED",
      category: "CYCLE_ORCHESTRATION",
      title: "Before 6:00 PM SLA Achieved — Cycle Closed with Zero Harvest Waste",
      reasoning: narration.text,
      metricsSummary: facts,
      usedGemini: narration.usedGemini,
      createdAt: new Date().toISOString(),
    });
  }

  setMeta("cycle_phase", nextPhase);
  return getSystemSnapshot();
}
