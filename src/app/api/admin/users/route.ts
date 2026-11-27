import { NextResponse } from "next/server";
import {
  appendAiLog,
  deleteBatchById,
  getMeta,
  getSystemSnapshot,
  getUserRecordById,
  getUsers,
  saveUserRecord,
} from "@/db/database";
import { requireRole } from "@/lib/auth";
import { CyclePhase } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRole(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ users: getUsers() });
}

export async function POST(request: Request) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      action: "TOGGLE_VERIFY" | "TOGGLE_ACTIVE" | "REMOVE_BATCH";
      userId?: string;
      batchId?: string;
    };

    const cyclePhase = getMeta("cycle_phase", "PRICING_OPEN") as CyclePhase;

    if (body.action === "REMOVE_BATCH" && body.batchId) {
      deleteBatchById(body.batchId);
      appendAiLog({
        id: `log-mod-${Date.now()}`,
        phase: cyclePhase,
        category: "GUARDRAIL",
        title: `Moderator Removed Flagged Batch (${body.batchId})`,
        reasoning: `Admin/Moderator ${auth.user.name} removed batch ${body.batchId} during quality & integrity review.`,
        metricsSummary: "Moderation action applied",
        usedGemini: false,
        createdAt: new Date().toISOString(),
      });
      return NextResponse.json({
        users: getUsers(),
        snapshot: getSystemSnapshot(auth.user),
      });
    }

    if (!body.userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const record = getUserRecordById(body.userId);
    if (!record) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (body.action === "TOGGLE_VERIFY") {
      record.verified = !record.verified;
    } else if (body.action === "TOGGLE_ACTIVE") {
      if (record.id === auth.user.id) {
        return NextResponse.json(
          { error: "You cannot suspend your own active admin session." },
          { status: 400 }
        );
      }
      record.active = !record.active;
    }

    saveUserRecord(record);

    appendAiLog({
      id: `log-usr-${Date.now()}`,
      phase: cyclePhase,
      category: "GUARDRAIL",
      title: `Account Moderated: ${record.name} (${record.role})`,
      reasoning: `Admin ${auth.user.name} updated account state -> Verified: ${record.verified}, Active: ${record.active}.`,
      metricsSummary: `Role ${record.role} | Email ${record.email}`,
      usedGemini: false,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      users: getUsers(),
      snapshot: getSystemSnapshot(auth.user),
    });
  } catch (error) {
    console.error("Admin moderation error:", error);
    return NextResponse.json(
      { error: "Failed to moderate account" },
      { status: 500 }
    );
  }
}
