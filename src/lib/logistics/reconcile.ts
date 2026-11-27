import { getRegionNode, resolveProduceProfile } from "@/lib/sri-lanka-data";
import {
  BackhaulLorry,
  DistrictHubKey,
  HarvestBatch,
  ProcessingJob,
} from "@/lib/types";

export interface LorryMatchScore {
  lorryId: string;
  score: number;
  isBackhaul: boolean;
  co2AvoidedKg: number;
  reason: string;
}

export interface MidnightReconciliationResult {
  updatedBatches: HarvestBatch[];
  updatedLorries: BackhaulLorry[];
  newProcessingJobs: ProcessingJob[];
  totalFreshAllocatedKg: number;
  totalSurplusDivertedKg: number;
  backhaulTripsMatched: number;
  co2AvoidedFromBackhaulKg: number;
  summaryBullets: string[];
}

function scoreLorryForBatch(
  lorry: BackhaulLorry,
  batch: HarvestBatch,
  neededKg: number
): LorryMatchScore | null {
  const remainingCap = lorry.capacityKg - lorry.assignedLoadKg;
  if (remainingCap < Math.min(neededKg, 20)) return null;
  if (lorry.originRegion !== batch.region) return null;

  let score = 50;
  const reasons: string[] = [];

  if (lorry.isBackhaul) {
    score += 45;
    reasons.push("empty return-leg backhaul (+45)");
  } else {
    reasons.push("dedicated regional lorry");
  }

  if (lorry.destinationHub === batch.assignedHub) {
    score += 25;
    reasons.push(`direct to ${batch.assignedHub} hub (+25)`);
  }

  // Livestock/dairy & delicate fruits/veg strongly prefer chilled covered vans
  const needsChill =
    batch.category === "LIVESTOCK_DAIRY" ||
    batch.shelfLifeHours < 50 ||
    batch.cropKey.includes("tomato") ||
    batch.cropKey.includes("strawberry");

  if (needsChill && lorry.vehicleType === "COVERED_CHILL") {
    score += 28;
    reasons.push("chilled cold-chain body suited (+28)");
  } else if (lorry.vehicleType === "BOX_VAN") {
    score += 12;
  }

  score -= Math.round(lorry.detourKm * 1.4);
  if (lorry.detourKm <= 8) {
    reasons.push(`low detour ${lorry.detourKm}km`);
  }

  const region = getRegionNode(batch.region);
  const routeDistanceKm =
    region.distanceToHubKm[lorry.destinationHub as DistrictHubKey] ?? 150;
  const co2AvoidedKg = lorry.isBackhaul
    ? Number((routeDistanceKm * 0.28 * Math.min(1, neededKg / 600)).toFixed(1))
    : Number((routeDistanceKm * 0.06).toFixed(1));

  return {
    lorryId: lorry.id,
    score,
    isBackhaul: lorry.isBackhaul,
    co2AvoidedKg,
    reason: reasons.join(", "),
  };
}

export function runMidnightReconciliation(
  batches: HarvestBatch[],
  lorries: BackhaulLorry[],
  existingJobs: ProcessingJob[]
): MidnightReconciliationResult {
  const clonedLorries: BackhaulLorry[] = lorries.map((l) => ({
    ...l,
    checkpoints: [...(l.checkpoints ?? [])],
  }));
  const updatedBatches: HarvestBatch[] = [];
  const newProcessingJobs: ProcessingJob[] = [];
  const summaryBullets: string[] = [];

  let totalFreshAllocatedKg = 0;
  let totalSurplusDivertedKg = 0;
  let backhaulTripsMatched = 0;
  let co2AvoidedFromBackhaulKg = 0;

  const existingBatchIdsWithJobs = new Set(existingJobs.map((j) => j.batchId));

  for (const rawBatch of batches) {
    const batch = { ...rawBatch };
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

    const freshMatched = Math.min(batch.gradeAKg, batch.orderedKg);
    const unsoldGradeA = Math.max(0, batch.gradeAKg - freshMatched);
    const surplusQty = unsoldGradeA + batch.gradeBKg;

    batch.divertedProcessingKg = surplusQty;
    totalFreshAllocatedKg += freshMatched;
    totalSurplusDivertedKg += surplusQty;

    if (freshMatched > 0) {
      let bestMatch: LorryMatchScore | null = null;
      for (const lorry of clonedLorries) {
        const candidate = scoreLorryForBatch(lorry, batch, freshMatched);
        if (candidate && (!bestMatch || candidate.score > bestMatch.score)) {
          bestMatch = candidate;
        }
      }

      if (bestMatch) {
        const targetLorry = clonedLorries.find(
          (l) => l.id === bestMatch!.lorryId
        );
        if (targetLorry) {
          const loadAdded = Math.min(
            freshMatched,
            targetLorry.capacityKg - targetLorry.assignedLoadKg
          );
          targetLorry.assignedLoadKg += loadAdded;
          targetLorry.co2AvoidedKg = Number(
            (targetLorry.co2AvoidedKg + bestMatch.co2AvoidedKg).toFixed(1)
          );
          targetLorry.status = "MATCHED";
          targetLorry.routeProgressPct = Math.max(targetLorry.routeProgressPct ?? 0, 20);
          targetLorry.currentCheckpoint = `QR Dispatch Locked · Morning pickup ${targetLorry.departureWindow} at ${batch.region}`;
          targetLorry.checkpoints.push({
            timestamp: new Date().toISOString(),
            stage: "MATCHED",
            location: `${batch.region} Collection Point`,
            note: `Assigned ${loadAdded} ${batch.unitLabel} ${batch.cropLabel} (${batch.farmerName})`,
            actor: "VIKI Dispatch",
          });
          batch.assignedLorryId = targetLorry.id;
          batch.assignedHub = targetLorry.destinationHub;
          if (bestMatch.isBackhaul) backhaulTripsMatched += 1;
          co2AvoidedFromBackhaulKg += bestMatch.co2AvoidedKg;

          summaryBullets.push(
            `${freshMatched} ${batch.unitLabel} ${batch.cropLabel} (${batch.farmerName}) → Lorry ${targetLorry.plateNumber} [${bestMatch.reason}]`
          );
        }
      }
      batch.status = "ALLOCATED_FRESH";
    } else {
      batch.status = "DIVERTED_PROCESSING";
    }

    if (surplusQty > 0 && !existingBatchIdsWithJobs.has(batch.id)) {
      const expectedOutputKg = Number(
        (surplusQty * profile.conversionYieldRatio).toFixed(1)
      );
      const packs = Math.max(
        1,
        Math.floor((expectedOutputKg * 1000) / profile.packWeightGrams)
      );
      const grossLkr = packs * profile.valueAddedRetailPerPackLkr;
      const processingCost = surplusQty * profile.processingCostPerRawKgLkr;
      const projectedFarmerNetLkr = Math.round(grossLkr * 0.76 - processingCost);
      const rawGlutAlternativeLkr = Math.round(
        surplusQty * batch.traditionalFarmPrice * 0.45
      );

      newProcessingJobs.push({
        id: `proc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        batchId: batch.id,
        farmerName: batch.farmerName,
        region: batch.region,
        category: batch.category,
        unitLabel: batch.unitLabel,
        cropLabel: batch.cropLabel,
        rawSurplusKg: surplusQty,
        targetProductName: profile.valueAddedProductName,
        unitType: profile.valueAddedUnitType,
        expectedOutputKg,
        projectedFarmerNetLkr,
        rawGlutAlternativeLkr,
        status: "QUEUED",
        qcScore: null,
        qcNotes: null,
        sop: null,
        createdAt: new Date().toISOString(),
      });

      summaryBullets.push(
        `${surplusQty} ${batch.unitLabel} surplus ${batch.cropLabel} diverted → ${profile.valueAddedProductName} (~${expectedOutputKg}kg output)`
      );
    }

    updatedBatches.push(batch);
  }

  return {
    updatedBatches,
    updatedLorries: clonedLorries,
    newProcessingJobs,
    totalFreshAllocatedKg,
    totalSurplusDivertedKg,
    backhaulTripsMatched,
    co2AvoidedFromBackhaulKg: Number(co2AvoidedFromBackhaulKg.toFixed(1)),
    summaryBullets,
  };
}
