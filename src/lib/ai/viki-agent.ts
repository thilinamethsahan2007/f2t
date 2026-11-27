import { FunctionDeclaration, Type } from "@google/genai";
import {
  appendAiLog,
  getBatches,
  getLorries,
  getMeta,
  getOrders,
  getProcessingJobs,
  getSystemSnapshot,
} from "@/db/database";
import { generateContentResilient, getGeminiClient } from "@/lib/ai/gemini";
import { resolveProduceProfile } from "@/lib/sri-lanka-data";
import { computeStatisticalDemandAndPrice } from "@/lib/stats/demand-pricing";
import { CyclePhase } from "@/lib/types";

export interface VikiToolTrace {
  toolName: string;
  args: Record<string, unknown>;
  resultPreview: string;
}

export interface VikiAskResult {
  answer: string;
  toolsInvoked: VikiToolTrace[];
  usedGemini: boolean;
}

const VIKI_TOOLS: FunctionDeclaration[] = [
  {
    name: "get_network_overview",
    description:
      "Get live F2T sustainability KPIs, current 24-hour cycle phase, active weather/market alert, and overall counts.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "inspect_harvest_batches",
    description:
      "Inspect uploaded evening harvest & livestock batches, optionally filtered by region or category (VEGETABLE, FRUIT, LIVESTOCK_DAIRY), including remaining unordered surplus risk.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        region: {
          type: Type.STRING,
          description:
            "Optional region filter: DAMBULLA, EMBILIPITIYA, JAFFNA, NUWARA_ELIYA, or MONARAGALA",
        },
        category: {
          type: Type.STRING,
          description:
            "Optional category filter: VEGETABLE, FRUIT, or LIVESTOCK_DAIRY",
        },
      },
    },
  },
  {
    name: "simulate_crop_pricing_shock",
    description:
      "Run the deterministic statistical demand and Responsible AI guardrail pricing model for a specific batch or crop under simulated supply multiplier or weather/festival shock.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        itemQuery: {
          type: Type.STRING,
          description:
            "Crop or item name/key to match against active batches (e.g., banana, tomato, milk, mango)",
        },
        supplyMultiplier: {
          type: Type.NUMBER,
          description:
            "Supply scaling factor, e.g., 1.4 for +40% harvest glut, 0.8 for -20% scarcity. Defaults to 1.0",
        },
        weatherCondition: {
          type: Type.STRING,
          description:
            "Optional weather or event shock such as 'Heavy monsoon rain' or 'Poya festival'",
        },
      },
      required: ["itemQuery"],
    },
  },
  {
    name: "inspect_backhaul_fleet",
    description:
      "Inspect registered empty return-leg (backhaul) and dedicated lorries, capacity utilization, routes, and CO2 savings.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        originRegion: {
          type: Type.STRING,
          description: "Optional origin region filter",
        },
      },
    },
  },
];

function executeVikiTool(
  name: string,
  rawArgs: Record<string, unknown>
): { data: unknown; preview: string } {
  if (name === "get_network_overview") {
    const snap = getSystemSnapshot();
    const data = {
      cyclePhase: snap.cyclePhase,
      weatherAlertNote: snap.weatherAlertNote,
      autoRescueEnabled: snap.autoRescueEnabled,
      kpis: snap.kpis,
      batchCount: snap.batches.length,
      orderCount: snap.orders.length,
      processingJobCount: snap.processingJobs.length,
      lorryCount: snap.lorries.length,
    };
    return {
      data,
      preview: `Phase ${snap.cyclePhase} | Waste prevented ${snap.kpis.totalWastePreventedKg}kg (${snap.kpis.wastePreventionRatePct}%)`,
    };
  }

  if (name === "inspect_harvest_batches") {
    const regionFilter = String(rawArgs.region ?? "").toUpperCase().trim();
    const catFilter = String(rawArgs.category ?? "").toUpperCase().trim();
    const batches = getBatches()
      .filter((b) => (!regionFilter ? true : b.region === regionFilter))
      .filter((b) => (!catFilter ? true : b.category === catFilter))
      .map((b) => ({
        id: b.id,
        farmerName: b.farmerName,
        region: b.region,
        category: b.category,
        item: b.cropLabel,
        unit: b.unitLabel,
        total: b.totalKg,
        gradeAFresh: b.gradeAKg,
        orderedFresh: b.orderedKg,
        unorderedFreshAtRisk: Math.max(0, b.gradeAKg - b.orderedKg),
        gradeBProcessing: b.gradeBKg,
        shelfLifeHours: b.shelfLifeHours,
        fairPrice: b.fairPricePerKg,
        farmerPayout: b.farmerPayoutPerKg,
        suggestedVA: b.aiAnalysis.suggestedValueAddedProduct,
        status: b.status,
      }));
    return {
      data: batches,
      preview: `Returned ${batches.length} batch(es)`,
    };
  }

  if (name === "simulate_crop_pricing_shock") {
    const q = String(rawArgs.itemQuery ?? "").toLowerCase().trim();
    const mult = Math.max(0.3, Math.min(3.0, Number(rawArgs.supplyMultiplier) || 1));
    const weather =
      String(rawArgs.weatherCondition ?? "").trim() ||
      getMeta("weather_alert_note", "");

    const batches = getBatches();
    const matched =
      batches.find(
        (b) =>
          b.cropLabel.toLowerCase().includes(q) ||
          b.cropKey.toLowerCase().includes(q)
      ) ?? batches[0];

    if (!matched) {
      return { data: { error: "No batches available" }, preview: "No batches found" };
    }

    const totalSupplyA = batches
      .filter((b) => b.cropKey === matched.cropKey)
      .reduce((s, b) => s + b.gradeAKg, 0);

    const simulatedSupply = Math.round(totalSupplyA * mult);
    const profile = resolveProduceProfile({
      cropKey: matched.cropKey,
      cropLabel: matched.cropLabel,
      category: matched.category,
      unitLabel: matched.unitLabel,
      farmerCostFloorLkr: matched.aiAnalysis.estimatedFarmerCostFloorLkr,
      traditionalFarmgateLkr: matched.traditionalFarmPrice,
      traditionalRetailLkr: matched.traditionalRetailPrice,
      shelfLifeHours: matched.shelfLifeHours,
      valueAddedProductName: matched.aiAnalysis.suggestedValueAddedProduct,
      valueAddedUnitType: matched.aiAnalysis.suggestedProcessingUnitType,
    });

    const forecast = computeStatisticalDemandAndPrice({
      cropKey: matched.cropKey,
      profile,
      totalRegionalSupplyAKg: simulatedSupply,
      shelfLifeHours: matched.shelfLifeHours,
      weatherAlertNote: weather,
    });

    const data = {
      item: matched.cropLabel,
      unit: matched.unitLabel,
      baselineSupplyA: totalSupplyA,
      simulatedSupplyA: simulatedSupply,
      supplyMultiplier: mult,
      weatherCondition: weather,
      forecast,
    };
    return {
      data,
      preview: `${matched.cropLabel} @ ${mult}x supply → Rs. ${forecast.fairCustomerPricePerKg}/${matched.unitLabel} (${forecast.guardrailTriggered})`,
    };
  }

  if (name === "inspect_backhaul_fleet") {
    const regionFilter = String(rawArgs.originRegion ?? "").toUpperCase().trim();
    const lorries = getLorries()
      .filter((l) => (!regionFilter ? true : l.originRegion === regionFilter))
      .map((l) => ({
        plateNumber: l.plateNumber,
        driverName: l.driverName,
        route: `${l.originRegion} -> ${l.destinationHub}`,
        isBackhaul: l.isBackhaul,
        vehicleType: l.vehicleType,
        capacityKg: l.capacityKg,
        assignedLoadKg: l.assignedLoadKg,
        freeCapacityKg: l.capacityKg - l.assignedLoadKg,
        detourKm: l.detourKm,
        co2AvoidedKg: l.co2AvoidedKg,
        status: l.status,
      }));
    return {
      data: lorries,
      preview: `Inspected ${lorries.length} lorries`,
    };
  }

  return { data: { error: `Unknown tool: ${name}` }, preview: "Unknown tool" };
}

function buildDeterministicFallbackAnswer(question: string): {
  answer: string;
  toolsInvoked: VikiToolTrace[];
} {
  const q = question.toLowerCase();
  const traces: VikiToolTrace[] = [];

  const ov = executeVikiTool("get_network_overview", {});
  traces.push({
    toolName: "get_network_overview",
    args: {},
    resultPreview: ov.preview,
  });

  const batchesRes = executeVikiTool("inspect_harvest_batches", {});
  traces.push({
    toolName: "inspect_harvest_batches",
    args: {},
    resultPreview: batchesRes.preview,
  });

  const batches = batchesRes.data as Array<{
    item: string;
    region: string;
    unit: string;
    unorderedFreshAtRisk: number;
    gradeBProcessing: number;
    suggestedVA: string;
  }>;

  if (q.includes("lorry") || q.includes("backhaul") || q.includes("truck") || q.includes("fuel")) {
    const fleet = executeVikiTool("inspect_backhaul_fleet", {});
    traces.push({
      toolName: "inspect_backhaul_fleet",
      args: {},
      resultPreview: fleet.preview,
    });
    const list = fleet.data as Array<{
      plateNumber: string;
      route: string;
      isBackhaul: boolean;
      freeCapacityKg: number;
    }>;
    const backhauls = list.filter((l) => l.isBackhaul);
    return {
      answer: `${backhauls.length} empty return-leg backhaul lorries are registered (${list.length} total fleet). Top available backhaul capacity: ${backhauls
        .map((l) => `${l.plateNumber} (${l.route}, ${l.freeCapacityKg}kg free)`)
        .join("; ")}.`,
      toolsInvoked: traces,
    };
  }

  if (q.includes("rain") || q.includes("monsoon") || q.includes("glut") || q.includes("price")) {
    const sim = executeVikiTool("simulate_crop_pricing_shock", {
      itemQuery: "banana",
      supplyMultiplier: 1.4,
      weatherCondition: "Heavy monsoon rain",
    });
    traces.push({
      toolName: "simulate_crop_pricing_shock",
      args: { itemQuery: "banana", supplyMultiplier: 1.4, weatherCondition: "Heavy monsoon rain" },
      resultPreview: sim.preview,
    });
    return {
      answer: `Simulated shock complete: ${sim.preview}. Responsible AI cost-floor protection keeps producer payouts safe while excess stock diverts at 12:00 AM.`,
      toolsInvoked: traces,
    };
  }

  const highestRisk = [...batches].sort(
    (a, b) =>
      b.unorderedFreshAtRisk + b.gradeBProcessing - (a.unorderedFreshAtRisk + a.gradeBProcessing)
  )[0];

  const jobs = getProcessingJobs();
  const orders = getOrders();
  return {
    answer: highestRisk
      ? `Highest surplus diversion priority tonight is ${highestRisk.item} in ${highestRisk.region} (${highestRisk.unorderedFreshAtRisk} ${highestRisk.unit} unordered fresh + ${highestRisk.gradeBProcessing} ${highestRisk.unit} Grade-B → ${highestRisk.suggestedVA}). Active orders: ${orders.length}, queued processing jobs: ${jobs.length}.`
      : "All active batches are reconciled with zero pending surplus risk.",
    toolsInvoked: traces,
  };
}

export async function askVikiSupervisor(question: string): Promise<VikiAskResult> {
  const cleanQuestion = question.trim();
  const ai = getGeminiClient();
  if (!ai) {
    const fb = buildDeterministicFallbackAnswer(cleanQuestion);
    return { ...fb, usedGemini: false };
  }

  const toolsInvoked: VikiToolTrace[] = [];

  try {
    const conversation: Array<{
      role: "user" | "model";
      parts: Array<Record<string, unknown>>;
    }> = [
      {
        role: "user",
        parts: [
          {
            text: `You are VIKI-Agri, the central AI supervisor for F2T Sri Lanka (Farm-to-Table & Transformation).
Use the provided tools to inspect live batches, backhaul lorries, KPIs, or simulate statistical price/weather shocks before answering.
Answer concisely in 2-4 crisp bullet points or sentences grounded strictly in the tool outputs.

Operator / Judge Question: "${cleanQuestion}"`,
          },
        ],
      },
    ];

    // Pin the working model from turn 0 across tool-calling turns so thought signatures stay consistent
    let pinnedModel: string | null = null;

    // Up to 3 tool-calling turns
    for (let turn = 0; turn < 3; turn++) {
      let response;
      if (pinnedModel !== null) {
        response = await ai.models.generateContent({
          model: pinnedModel,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          contents: conversation as any,
          config: {
            tools: [{ functionDeclarations: VIKI_TOOLS }],
          },
        });
      } else {
        const res = await generateContentResilient(ai, {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          contents: conversation as any,
          config: {
            tools: [{ functionDeclarations: VIKI_TOOLS }],
          },
        });
        response = res.response;
        pinnedModel = res.modelUsed;
      }

      const calls = response.functionCalls;
      if (!calls || calls.length === 0) {
        const text = response.text?.trim();
        if (text) {
          const cyclePhase = getMeta("cycle_phase", "PRICING_OPEN") as CyclePhase;
          appendAiLog({
            id: `log-ask-${Date.now()}`,
            phase: cyclePhase,
            category: "CYCLE_ORCHESTRATION",
            title: `VIKI Query Answered: "${cleanQuestion.slice(0, 64)}"`,
            reasoning: text,
            metricsSummary:
              toolsInvoked.length > 0
                ? `Tools executed: ${toolsInvoked.map((t) => t.toolName).join(", ")}`
                : "Direct reasoning",
            usedGemini: true,
            createdAt: new Date().toISOString(),
          });
          return { answer: text, toolsInvoked, usedGemini: true };
        }
        break;
      }

      // Preserve exact model Content (including Gemini 3.x thought_signature parts)
      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) {
        conversation.push(
          modelContent as unknown as {
            role: "model";
            parts: Array<Record<string, unknown>>;
          }
        );
      } else {
        conversation.push({
          role: "model",
          parts: calls.map((c) => ({
            functionCall: {
              name: c.name,
              args: c.args ?? {},
            },
          })),
        });
      }

      // Execute each requested tool and pass functionResponse back
      const responseParts: Array<Record<string, unknown>> = [];
      for (const call of calls) {
        const toolName = call.name || "unknown";
        const args = (call.args as Record<string, unknown>) ?? {};
        const executed = executeVikiTool(toolName, args);
        toolsInvoked.push({
          toolName,
          args,
          resultPreview: executed.preview,
        });
        responseParts.push({
          functionResponse: {
            name: toolName,
            response: { result: executed.data },
          },
        });
      }

      conversation.push({
        role: "user",
        parts: responseParts,
      });
    }

    const fb = buildDeterministicFallbackAnswer(cleanQuestion);
    return {
      answer: fb.answer,
      toolsInvoked: toolsInvoked.length > 0 ? toolsInvoked : fb.toolsInvoked,
      usedGemini: false,
    };
  } catch (err) {
    console.error("VIKI Ask tool-calling fallback:", err);
    const fb = buildDeterministicFallbackAnswer(cleanQuestion);
    return { ...fb, usedGemini: false };
  }
}
