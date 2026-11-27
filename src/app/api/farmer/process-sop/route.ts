import { NextResponse } from "next/server";
import {
  appendAiLog,
  getMeta,
  getProcessingJobs,
  getSystemSnapshot,
  getValueAddedProducts,
  saveProcessingJob,
  saveValueAddedProduct,
} from "@/db/database";
import { requireRole } from "@/lib/auth";
import {
  generateProcessingSop,
  inspectValueAddedQc,
} from "@/lib/ai/processing-copilot";
import { CyclePhase } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireRole(["FARMER", "LOGISTICS", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      action: "GENERATE_SOP" | "RUN_QC";
      jobId: string;
      language?: "en" | "si" | "ta";
      qcImageDataUrl?: string | null;
    };

    const jobs = getProcessingJobs();
    const job = jobs.find((j) => j.id === body.jobId);
    if (!job) {
      return NextResponse.json(
        { error: "Processing job not found" },
        { status: 404 }
      );
    }

    const cyclePhase = getMeta("cycle_phase", "PRICING_OPEN") as CyclePhase;

    if (body.action === "GENERATE_SOP") {
      const lang = body.language ?? "en";
      const sop = await generateProcessingSop(job, lang);
      job.sop = sop;
      if (job.status === "QUEUED") {
        job.status = "IN_PROGRESS";
      }
      saveProcessingJob(job);

      appendAiLog({
        id: `log-sop-${Date.now()}`,
        phase: cyclePhase,
        category: "SOP_COPILOT",
        title: `Generated ${lang.toUpperCase()} Processing SOP: ${job.targetProductName}`,
        reasoning: `Guided ${job.farmerName} (${job.region}) on transforming ${job.rawSurplusKg}kg surplus ${job.cropLabel} into ${sop.expectedPacks} packs (+${sop.profitUpliftPct}% farmer profit uplift over raw glut salvage).`,
        metricsSummary: `Input: ${job.rawSurplusKg}kg | Output: ${sop.expectedOutputKg}kg | Net Farmer Value: Rs. ${sop.projectedFarmerNetLkr.toLocaleString()}`,
        usedGemini: sop.usedGemini,
        createdAt: new Date().toISOString(),
      });

      return NextResponse.json({
        job,
        snapshot: getSystemSnapshot(auth.user),
      });
    }

    if (body.action === "RUN_QC") {
      const qc = await inspectValueAddedQc(job, body.qcImageDataUrl);
      job.qcScore = qc.qcScore;
      job.qcNotes = qc.qcNotes;
      job.status = "QC_VERIFIED";
      saveProcessingJob(job);

      // Restock storefront value-added product
      const vaProducts = getValueAddedProducts();
      const targetVa = vaProducts.find(
        (p) => p.name === job.targetProductName || p.region === job.region
      );
      if (targetVa) {
        targetVa.stockPacks += Math.max(8, Math.round(job.expectedOutputKg * 6));
        targetVa.qcVerified = true;
        saveValueAddedProduct(targetVa);
      }

      appendAiLog({
        id: `log-qc-${Date.now()}`,
        phase: cyclePhase,
        category: "SOP_COPILOT",
        title: `Finished Product QC Passed (${qc.qcScore}/100): ${job.targetProductName}`,
        reasoning: qc.qcNotes,
        metricsSummary: `Batch ${job.id} verified and listed on 24/7 Value-Added Market`,
        usedGemini: qc.usedGemini,
        createdAt: new Date().toISOString(),
      });

      return NextResponse.json({
        job,
        snapshot: getSystemSnapshot(auth.user),
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Processing copilot error:", error);
    return NextResponse.json(
      { error: "Failed to run processing copilot" },
      { status: 500 }
    );
  }
}
