import { NextResponse } from "next/server";
import {
  getSystemSnapshot,
  getUserRecordByEmail,
  saveUserRecord,
} from "@/db/database";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      password?: string;
      role?: UserRole;
      regionOrHub?: string;
    };

    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const phone = body.phone?.trim() || "+94 77 000 0000";
    const password = body.password || "";
    const role: UserRole =
      body.role === "FARMER" ||
      body.role === "CONSUMER" ||
      body.role === "LOGISTICS"
        ? body.role
        : "CONSUMER";
    const regionOrHub = body.regionOrHub?.trim() || "COLOMBO";

    if (!name || !email || password.length < 4) {
      return NextResponse.json(
        { error: "Name, valid email, and password (4+ chars) are required." },
        { status: 400 }
      );
    }

    if (getUserRecordByEmail(email)) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const newRecord = {
      id: `usr-${Date.now()}`,
      name,
      email,
      phone,
      role,
      regionOrHub,
      verified: role === "CONSUMER",
      active: true,
      passwordHash: hashPassword(password),
      createdAt: now,
    };

    saveUserRecord(newRecord);

    const token = signSessionToken(newRecord.id, newRecord.role);
    const { passwordHash: _omit, ...safeUser } = newRecord;
    void _omit;

    const res = NextResponse.json({
      user: safeUser,
      snapshot: getSystemSnapshot(safeUser),
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
