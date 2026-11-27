import { NextResponse } from "next/server";
import { getSystemSnapshot } from "@/db/database";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    const snapshot = getSystemSnapshot(user);
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("Failed to get F2T state:", error);
    return NextResponse.json(
      { error: "Failed to load F2T system state" },
      { status: 500 }
    );
  }
}
