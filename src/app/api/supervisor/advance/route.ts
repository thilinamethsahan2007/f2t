import { NextResponse } from "next/server";
import { getSystemSnapshot, setMeta } from "@/db/database";
import { requireRole } from "@/lib/auth";
import { advanceSystemCycle } from "@/lib/ai/supervisor";
import { CyclePhase } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      targetPhase?: CyclePhase;
      weatherAlertNote?: string;
    };

    if (typeof body.weatherAlertNote === "string") {
      setMeta("weather_alert_note", body.weatherAlertNote.trim());
    }

    if (body.targetPhase || !body.weatherAlertNote) {
      await advanceSystemCycle(body.targetPhase);
    }

    return NextResponse.json({ snapshot: getSystemSnapshot(auth.user) });
  } catch (error) {
    console.error("Supervisor advance error:", error);
    return NextResponse.json(
      { error: "Failed to advance AI supervisor cycle" },
      { status: 500 }
    );
  }
}
