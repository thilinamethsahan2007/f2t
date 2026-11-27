import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getUserById } from "@/db/database";
import { UserAccount, UserRole } from "@/lib/types";

export const SESSION_COOKIE_NAME = "f2t_session";

function getAuthSecret(): string {
  return (
    process.env.F2T_AUTH_SECRET?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    "f2t-devfest-srilanka-2026-session-key"
  );
}

export function signSessionToken(userId: string, role: UserRole): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, role, iat: Date.now() })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string
): { uid: string; role: UserRole } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid: string; role: UserRole };
    return parsed?.uid ? parsed : null;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<UserAccount | null> {
  const store = await cookies();
  const rawToken = store.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  const decoded = verifySessionToken(rawToken);
  if (!decoded) return null;
  const user = getUserById(decoded.uid);
  if (!user || !user.active) return null;
  return user;
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<{ user: UserAccount; errorResponse?: never } | { user?: never; errorResponse: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in on /login." },
        { status: 401 }
      ),
    };
  }
  if (!allowedRoles.includes(user.role)) {
    return {
      errorResponse: NextResponse.json(
        {
          error: `Access denied for role ${user.role}. Allowed: ${allowedRoles.join(", ")}.`,
        },
        { status: 403 }
      ),
    };
  }
  return { user };
}
