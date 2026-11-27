import { NextResponse } from "next/server";
import {
  appendAiLog,
  getBatches,
  getMeta,
  getSystemSnapshot,
  saveBatch,
} from "@/db/database";
import { requireRole } from "@/lib/auth";
import { gradeHarvestWithGemini } from "@/lib/ai/vision-grader";
import { resolveProduceProfile } from "@/lib/sri-lanka-data";
import { computeStatisticalDemandAndPrice } from "@/lib/stats/demand-pricing";
import {
  CyclePhase,
  DistrictHubKey,
  ProduceCategory,
  RegionKey,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireRole(["FARMER", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      farmerName?: string;
      farmerPhone?: string;
      region?: RegionKey;
      categoryHint?: ProduceCategory;
      itemNameInput?: string;
      cropHintKey?: string;
      unitLabel?: string;
      totalKg?: number;
      farmerNote?: string;
      assignedHub?: DistrictHubKey;
      imageDataUrl?: string | null;
    };

    const farmerName = body.farmerName?.trim() || "Ruwan Bandaranayake";
    const farmerPhone = body.farmerPhone?.trim() || "+94 77 555 0199";
    const region: RegionKey = body.region || "EMBILIPITIYA";
    const totalKg = Math.max(1, Math.min(10000, Number(body.totalKg) || 120));
    const farmerNote = body.farmerNote?.trim() || "";
    const assignedHub: DistrictHubKey = body.assignedHub || "COLOMBO";

    // 1. Run Gemini Multimodal Vision & Multilingual Grader on ANY vegetable, fruit, or livestock/dairy item
    const aiAnalysis = await gradeHarvestWithGemini({
      region,
      categoryHint: body.categoryHint,
      itemNameInput: body.itemNameInput || body.cropHintKey,
      unitLabel: body.unitLabel,
      farmerNote,
      totalKg,
      imageDataUrl: body.imageDataUrl,
    });

    const profile = resolveProduceProfile({
      cropKey: aiAnalysis.cropKey,
      cropLabel: aiAnalysis.cropLabel,
      category: aiAnalysis.category,
      unitLabel: aiAnalysis.unitLabel,
      farmerCostFloorLkr: aiAnalysis.estimatedFarmerCostFloorLkr,
      traditionalFarmgateLkr: aiAnalysis.estimatedTraditionalFarmgateLkr,
      traditionalRetailLkr: aiAnalysis.estimatedTraditionalRetailLkr,
      shelfLifeHours: aiAnalysis.shelfLifeHours,
      valueAddedProductName: aiAnalysis.suggestedValueAddedProduct,
      valueAddedUnitType: aiAnalysis.suggestedProcessingUnitType,
    });

    const gradeAKg = Math.round((totalKg * aiAnalysis.gradeAPercent) / 100);
    const gradeBKg = totalKg - gradeAKg;

    const existingBatches = getBatches();
    const existingSupplyForCrop = existingBatches
      .filter((b) => b.cropKey === aiAnalysis.cropKey)
      .reduce((sum, b) => sum + b.gradeAKg, 0);

    const weatherAlertNote = getMeta("weather_alert_note", "");
    const forecast = computeStatisticalDemandAndPrice({
      cropKey: aiAnalysis.cropKey,
      profile,
      totalRegionalSupplyAKg: existingSupplyForCrop + gradeAKg,
      shelfLifeHours: aiAnalysis.shelfLifeHours,
      weatherAlertNote,
    });

    const batchId = `batch-${Date.now()}`;
    const cyclePhase = getMeta("cycle_phase", "PRICING_OPEN") as CyclePhase;

    const newBatch = {
      id: batchId,
      farmerName,
      farmerPhone,
      region,
      cropKey: aiAnalysis.cropKey,
      cropLabel: aiAnalysis.cropLabel,
      category: aiAnalysis.category,
      unitLabel: aiAnalysis.unitLabel,
      variety: aiAnalysis.variety,
      totalKg,
      gradeAKg,
      gradeBKg,
      ripenessPercent: aiAnalysis.ripenessPercent,
      shelfLifeHours: aiAnalysis.shelfLifeHours,
      farmerNote,
      imageDataUrl: body.imageDataUrl || null,
      aiAnalysis,
      predictedDemandKg: forecast.predictedDemandKg,
      fairPricePerKg: forecast.fairCustomerPricePerKg,
      farmerPayoutPerKg: forecast.farmerPayoutPerKg,
      traditionalFarmPrice: profile.traditionalFarmgateLkr,
      traditionalRetailPrice: profile.traditionalRetailLkr,
      orderedKg: 0,
      divertedProcessingKg: 0,
      assignedLorryId: null,
      assignedHub,
      status:
        cyclePhase === "EVENING_INTAKE"
          ? ("UPLOADED" as const)
          : ("PRICED" as const),
      createdAt: new Date().toISOString(),
    };

    saveBatch(newBatch);

    appendAiLog({
      id: `log-intake-${Date.now()}`,
      phase: cyclePhase,
      category: "VISION_GRADING",
      title: `Evening Intake Graded [${aiAnalysis.category}]: ${totalKg} ${aiAnalysis.unitLabel} ${aiAnalysis.cropLabel} (${farmerName})`,
      reasoning: `${aiAnalysis.farmerSummaryEn} | Statistical engine priced at Rs. ${forecast.fairCustomerPricePerKg}/${aiAnalysis.unitLabel} (Producer receives Rs. ${forecast.farmerPayoutPerKg}/${aiAnalysis.unitLabel} vs traditional Rs. ${profile.traditionalFarmgateLkr}/${aiAnalysis.unitLabel}). ${forecast.guardrailNote}`,
      metricsSummary: `Grade A: ${gradeAKg} ${aiAnalysis.unitLabel} | Grade B Processing: ${gradeBKg} ${aiAnalysis.unitLabel} | Shelf life: ${aiAnalysis.shelfLifeHours}h`,
      usedGemini: aiAnalysis.usedGemini,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      batch: newBatch,
      forecast,
      snapshot: getSystemSnapshot(auth.user),
    });
  } catch (error) {
    console.error("Farmer intake error:", error);
    return NextResponse.json(
      { error: "Failed to grade harvest batch" },
      { status: 500 }
    );
  }
}
