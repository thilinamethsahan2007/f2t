import { NextResponse } from "next/server";
import { getSystemSnapshot } from "@/db/database";
import { requireRole } from "@/lib/auth";
import { askVikiSupervisor } from "@/lib/ai/viki-agent";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as { question?: string };
    const question = body.question?.trim();
    if (!question) {
      return NextResponse.json(
        { error: "Please enter a question for VIKI." },
        { status: 400 }
      );
    }

    const result = await askVikiSupervisor(question);
    return NextResponse.json({
      ...result,
      snapshot: getSystemSnapshot(auth.user),
    });
  } catch (error) {
    console.error("VIKI ask route error:", error);
    return NextResponse.json(
      { error: "Failed to process VIKI supervisor query" },
      { status: 500 }
    );
  }
}
