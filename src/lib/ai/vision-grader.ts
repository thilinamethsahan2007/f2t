import { Type } from "@google/genai";
import {
  generateContentResilient,
  getGeminiClient,
  parseImageDataUrl,
} from "@/lib/ai/gemini";
import {
  getRegionNode,
  resolveProduceProfile,
  slugifyProduceKey,
} from "@/lib/sri-lanka-data";
import {
  HarvestAiAnalysis,
  ProcessingUnitType,
  ProduceCategory,
  RegionKey,
} from "@/lib/types";

export interface GradeHarvestInput {
  region: RegionKey;
  categoryHint?: ProduceCategory;
  itemNameInput?: string;
  unitLabel?: string;
  farmerNote: string;
  totalKg: number;
  imageDataUrl?: string | null;
}

function inferCategoryFromText(
  text: string,
  hint?: ProduceCategory
): ProduceCategory {
  const t = text.toLowerCase();
  if (
    t.includes("milk") ||
    t.includes("curd") ||
    t.includes("egg") ||
    t.includes("chicken") ||
    t.includes("poultry") ||
    t.includes("fish") ||
    t.includes("prawn") ||
    t.includes("beef") ||
    t.includes("mutton") ||
    t.includes("goat") ||
    t.includes("කිරි") ||
    t.includes("බිත්තර") ||
    t.includes("මාළු") ||
    t.includes("பால்") ||
    t.includes("முட்டை")
  ) {
    return "LIVESTOCK_DAIRY";
  }
  if (
    t.includes("banana") ||
    t.includes("mango") ||
    t.includes("papaya") ||
    t.includes("pineapple") ||
    t.includes("watermelon") ||
    t.includes("guava") ||
    t.includes("avocado") ||
    t.includes("strawberry") ||
    t.includes("woodapple") ||
    t.includes("කෙසෙල්") ||
    t.includes("අඹ") ||
    t.includes("மாம்பழம்")
  ) {
    return "FRUIT";
  }
  if (hint) return hint;
  return "VEGETABLE";
}

function buildFallbackAnalysis(input: GradeHarvestInput): HarvestAiAnalysis {
  const combinedText = `${input.itemNameInput ?? ""} ${input.farmerNote}`;
  const category = inferCategoryFromText(combinedText, input.categoryHint);
  const region = getRegionNode(input.region);
  const label =
    input.itemNameInput?.trim() ||
    (category === "LIVESTOCK_DAIRY"
      ? "Fresh Farm Milk / Poultry"
      : category === "FRUIT"
      ? "Regional Fresh Fruit"
      : "Regional Fresh Vegetable");

  const profile = resolveProduceProfile({
    cropLabel: label,
    category,
    unitLabel: input.unitLabel,
  });

  const noteLower = input.farmerNote.toLowerCase();
  const isUrgent =
    category === "LIVESTOCK_DAIRY" ||
    noteLower.includes("ripe") ||
    noteLower.includes("fast") ||
    noteLower.includes("soft") ||
    noteLower.includes("surplus") ||
    noteLower.includes("ඉක්මනින්") ||
    noteLower.includes("ඉදෙන") ||
    noteLower.includes("பழுத்த");

  const gradeAPercent = isUrgent ? 65 : 80;
  const gradeBPercent = 100 - gradeAPercent;
  const ripenessPercent = category === "LIVESTOCK_DAIRY" ? 90 : isUrgent ? 80 : 62;
  const shelfLifeHours = Math.max(
    18,
    Math.round(profile.shelfLifeHoursFresh * (isUrgent ? 0.72 : 0.94))
  );

  const gradeAKg = Math.round((input.totalKg * gradeAPercent) / 100);
  const gradeBKg = input.totalKg - gradeAKg;

  return {
    cropKey: profile.cropKey,
    cropLabel: profile.cropLabel,
    category,
    unitLabel: profile.unitLabel,
    variety: profile.defaultVariety,
    confidence: 0.9,
    gradeAPercent,
    gradeBPercent,
    ripenessPercent,
    shelfLifeHours,
    defectsDetected:
      category === "LIVESTOCK_DAIRY"
        ? ["Cold-chain urgency (< 24h fresh window)", "Chilled lorry priority"]
        : isUrgent
        ? ["Fast-ripening batch", "Excess queued for regional micro-processing"]
        : ["Minor natural size variation"],
    recommendedAction:
      gradeBPercent >= 30 ? "SPLIT_FRESH_AND_PROCESS" : "FRESH_PRIORITY",
    suggestedValueAddedProduct: profile.valueAddedProductName,
    suggestedProcessingUnitType: profile.valueAddedUnitType,
    estimatedFarmerCostFloorLkr: profile.farmerCostFloorLkr,
    estimatedTraditionalFarmgateLkr: profile.traditionalFarmgateLkr,
    estimatedTraditionalRetailLkr: profile.traditionalRetailLkr,
    farmerSummaryEn: `${input.totalKg} ${profile.unitLabel} ${profile.cropLabel} (${region.name}): ${gradeAKg} ${profile.unitLabel} Grade-A for Direct Fresh Market; ${gradeBKg} ${profile.unitLabel} flagged for ${profile.valueAddedProductName}.`,
    farmerSummaryLocalized: `සිංහල: ${region.sinhalaName} ${profile.cropLabel} (${input.totalKg} ${profile.unitLabel}) — ${gradeAKg} ${profile.unitLabel} සෘජු වෙළඳපොළට සහ ${gradeBKg} ${profile.unitLabel} ${profile.valueAddedProductName} සඳහා වෙන් කෙරේ.`,
    usedGemini: false,
  };
}

export async function gradeHarvestWithGemini(
  input: GradeHarvestInput
): Promise<HarvestAiAnalysis> {
  const ai = getGeminiClient();
  if (!ai) {
    return buildFallbackAnalysis(input);
  }

  const region = getRegionNode(input.region);
  const unitHint = input.unitLabel || "kg";

  const promptText = `You are F2T VIKI-Agri, an expert Sri Lankan agricultural, horticultural, and livestock/dairy/fisheries quality-grading and market-economics AI.
Analyze this evening producer upload (before 8:00 PM cutoff) from ${region.name}, Sri Lanka.

Producer's stated item name (may be empty if relying on photo!): "${input.itemNameInput?.trim() || "Auto-detect from photo/note"}"
Producer's category hint: "${input.categoryHint || "Auto-detect"}"
Batch quantity: ${input.totalKg} ${unitHint}
Producer note (may be Sinhala, Tamil, Singlish, Tanglish, or English): "${input.farmerNote || "No note provided"}"
Regional processing hub available: ${region.processingCenterName} (${region.processingCapabilities.join(", ")})

TASKS:
1. Identify the exact agricultural, fruit, vegetable, or livestock/dairy/fishery item from the photo and/or text (DO NOT force it into a fixed list; name whatever is actually shown or entered, e.g., "Brinjal (Wambatu)", "Fresh Cow Milk", "Free-Range Eggs", "Pineapple", "Lagoon Prawns", "Embul Banana").
2. Classify category strictly as one of: "VEGETABLE", "FRUIT", or "LIVESTOCK_DAIRY".
3. Evaluate visual freshness/quality and estimate:
   - gradeAPercent (20 to 95): firm/fresh enough for direct consumer delivery tomorrow
   - gradeBPercent (100 - gradeAPercent): overripe, blemished, or surplus suited for value-added transformation
   - ripenessPercent (0-100; for livestock/dairy/eggs, freshness readiness 70-98)
   - shelfLifeHours (12 to 168)
4. Recommend the best regional value-added transformation product for surplus (e.g., Banana -> Crispy Banana Chips, Milk -> Clay-Pot Curd & Ghee, Tomatoes -> Chutney/Sun-Dried Flakes, Fish -> Hygienic Smoked/Dried Fish, Brinjal -> Dehydrated Brinjal / Moju) and pick unitType strictly from: "SOLAR_DEHYDRATOR", "BATCH_CHIP_FRYER", "PULP_JAM_KETTLE", "CHILL_DAIRY_CULTURE", "SMOKE_DRY_UNIT".
5. Estimate realistic Sri Lankan LKR prices per ${unitHint}:
   - estimatedFarmerCostFloorLkr (producer break-even + fair living margin)
   - estimatedTraditionalFarmgateLkr (what middlemen usually pay)
   - estimatedTraditionalRetailLkr (typical Colombo supermarket/retail price)
6. Write a concise English summary AND a helpful Sinhala or Tamil localized summary matching the farmer note's language (default Sinhala).`;

  const contents: Array<string | { inlineData: { mimeType: string; data: string } }> = [
    promptText,
  ];

  if (input.imageDataUrl) {
    const parsedImg = parseImageDataUrl(input.imageDataUrl);
    if (parsedImg) {
      contents.push({
        inlineData: {
          mimeType: parsedImg.mimeType,
          data: parsedImg.base64Data,
        },
      });
    }
  }

  try {
    const { response } = await generateContentResilient(ai, {
      contents,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cropLabel: { type: Type.STRING },
            category: { type: Type.STRING },
            unitLabel: { type: Type.STRING },
            variety: { type: Type.STRING },
            confidence: { type: Type.NUMBER },
            gradeAPercent: { type: Type.NUMBER },
            gradeBPercent: { type: Type.NUMBER },
            ripenessPercent: { type: Type.NUMBER },
            shelfLifeHours: { type: Type.NUMBER },
            defectsDetected: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            recommendedAction: { type: Type.STRING },
            suggestedValueAddedProduct: { type: Type.STRING },
            suggestedProcessingUnitType: { type: Type.STRING },
            estimatedFarmerCostFloorLkr: { type: Type.NUMBER },
            estimatedTraditionalFarmgateLkr: { type: Type.NUMBER },
            estimatedTraditionalRetailLkr: { type: Type.NUMBER },
            farmerSummaryEn: { type: Type.STRING },
            farmerSummaryLocalized: { type: Type.STRING },
          },
          required: [
            "cropLabel",
            "category",
            "unitLabel",
            "variety",
            "confidence",
            "gradeAPercent",
            "gradeBPercent",
            "ripenessPercent",
            "shelfLifeHours",
            "defectsDetected",
            "recommendedAction",
            "suggestedValueAddedProduct",
            "suggestedProcessingUnitType",
            "estimatedFarmerCostFloorLkr",
            "estimatedTraditionalFarmgateLkr",
            "estimatedTraditionalRetailLkr",
            "farmerSummaryEn",
            "farmerSummaryLocalized",
          ],
        },
      },
    });

    const rawJson = response.text;
    if (!rawJson) return buildFallbackAnalysis(input);

    const parsed = JSON.parse(rawJson) as Omit<
      HarvestAiAnalysis,
      "cropKey" | "usedGemini"
    >;

    const category: ProduceCategory =
      parsed.category === "FRUIT" ||
      parsed.category === "VEGETABLE" ||
      parsed.category === "LIVESTOCK_DAIRY"
        ? parsed.category
        : inferCategoryFromText(
            `${parsed.cropLabel} ${input.farmerNote}`,
            input.categoryHint
          );

    const validUnits: ProcessingUnitType[] = [
      "SOLAR_DEHYDRATOR",
      "BATCH_CHIP_FRYER",
      "PULP_JAM_KETTLE",
      "CHILL_DAIRY_CULTURE",
      "SMOKE_DRY_UNIT",
    ];
    const unitType: ProcessingUnitType = validUnits.includes(
      parsed.suggestedProcessingUnitType as ProcessingUnitType
    )
      ? (parsed.suggestedProcessingUnitType as ProcessingUnitType)
      : category === "LIVESTOCK_DAIRY"
      ? "CHILL_DAIRY_CULTURE"
      : "SOLAR_DEHYDRATOR";

    const finalLabel =
      input.itemNameInput?.trim() || parsed.cropLabel || "Regional Produce";
    const gradeA = Math.min(95, Math.max(20, Math.round(parsed.gradeAPercent)));
    const gradeB = 100 - gradeA;

    const action: HarvestAiAnalysis["recommendedAction"] =
      parsed.recommendedAction === "IMMEDIATE_PROCESSING" ||
      parsed.recommendedAction === "FRESH_PRIORITY" ||
      parsed.recommendedAction === "SPLIT_FRESH_AND_PROCESS"
        ? parsed.recommendedAction
        : gradeB >= 30
        ? "SPLIT_FRESH_AND_PROCESS"
        : "FRESH_PRIORITY";

    return {
      cropKey: slugifyProduceKey(finalLabel),
      cropLabel: finalLabel,
      category,
      unitLabel: input.unitLabel || parsed.unitLabel || "kg",
      variety: parsed.variety || `Sri Lankan ${finalLabel}`,
      confidence: Math.min(0.99, Math.max(0.55, Number(parsed.confidence) || 0.92)),
      gradeAPercent: gradeA,
      gradeBPercent: gradeB,
      ripenessPercent: Math.min(98, Math.max(15, Math.round(parsed.ripenessPercent))),
      shelfLifeHours: Math.min(168, Math.max(12, Math.round(parsed.shelfLifeHours))),
      defectsDetected:
        Array.isArray(parsed.defectsDetected) && parsed.defectsDetected.length > 0
          ? parsed.defectsDetected
          : ["Minor harvest variability"],
      recommendedAction: action,
      suggestedValueAddedProduct:
        parsed.suggestedValueAddedProduct || `Processed ${finalLabel}`,
      suggestedProcessingUnitType: unitType,
      estimatedFarmerCostFloorLkr: Math.max(
        40,
        Math.round(parsed.estimatedFarmerCostFloorLkr || 140)
      ),
      estimatedTraditionalFarmgateLkr: Math.max(
        25,
        Math.round(parsed.estimatedTraditionalFarmgateLkr || 95)
      ),
      estimatedTraditionalRetailLkr: Math.max(
        80,
        Math.round(parsed.estimatedTraditionalRetailLkr || 340)
      ),
      farmerSummaryEn: parsed.farmerSummaryEn,
      farmerSummaryLocalized: parsed.farmerSummaryLocalized,
      usedGemini: true,
    };
  } catch (err) {
    console.error("Gemini vision grading error, falling back gracefully:", err);
    return buildFallbackAnalysis(input);
  }
}
