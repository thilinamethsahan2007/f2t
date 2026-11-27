import { NextResponse } from "next/server";
import {
  getSystemSnapshot,
  getUserRecordByEmail,
  getUsers,
} from "@/db/database";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      demoRole?: UserRole;
    };

    let matchedRecord = null;

    if (body.demoRole) {
      const demoEmailMap: Record<UserRole, string> = {
        FARMER: "kamal@f2t.lk",
        CONSUMER: "anushka@f2t.lk",
        LOGISTICS: "ruwan@f2t.lk",
        ADMIN: "admin@f2t.lk",
      };
      matchedRecord = getUserRecordByEmail(demoEmailMap[body.demoRole]);
      if (!matchedRecord) {
        const firstByRole = getUsers().find((u) => u.role === body.demoRole);
        if (firstByRole) {
          matchedRecord = getUserRecordByEmail(firstByRole.email);
        }
      }
    } else {
      const email = body.email?.trim() || "";
      const password = body.password || "";
      if (!email || !password) {
        return NextResponse.json(
          { error: "Email and password are required." },
          { status: 400 }
        );
      }
      const record = getUserRecordByEmail(email);
      if (!record || !verifyPassword(password, record.passwordHash)) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        );
      }
      matchedRecord = record;
    }

    if (!matchedRecord) {
      return NextResponse.json(
        { error: "Account not found." },
        { status: 404 }
      );
    }

    if (!matchedRecord.active) {
      return NextResponse.json(
        { error: "This account has been suspended by an Admin/Moderator." },
        { status: 403 }
      );
    }

    const token = signSessionToken(matchedRecord.id, matchedRecord.role);
    const { passwordHash: _omit, ...safeUser } = matchedRecord;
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
    console.error("Login error:", error);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
