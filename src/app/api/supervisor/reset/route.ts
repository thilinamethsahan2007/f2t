import { NextResponse } from "next/server";
import { getSystemSnapshot, resetDatabaseToSeed } from "@/db/database";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireRole(["ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    resetDatabaseToSeed();
    return NextResponse.json({ snapshot: getSystemSnapshot(auth.user) });
  } catch (error) {
    console.error("Reset cycle error:", error);
    return NextResponse.json(
      { error: "Failed to reset demo cycle" },
      { status: 500 }
    );
  }
}
