"use client";

import Link from "next/link";
import { useState } from "react";
import { Lock, ShieldAlert, UserCheck } from "lucide-react";
import { UserAccount, UserRole } from "@/lib/types";

interface RoleGateProps {
  currentUser: UserAccount | null;
  allowedRoles: UserRole[];
  portalTitle: string;
  onAuthUpdated: () => Promise<void> | void;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  FARMER: "Farmer / Producer",
  CONSUMER: "Consumer / Buyer",
  LOGISTICS: "Logistics & Hub Partner",
  ADMIN: "Admin & Moderator",
};

export function RoleGate({
  currentUser,
  allowedRoles,
  portalTitle,
  onAuthUpdated,
  children,
}: RoleGateProps) {
  const [switching, setSwitching] = useState(false);

  if (currentUser && allowedRoles.includes(currentUser.role)) {
    return <>{children}</>;
  }

  const quickLogin = async (role: UserRole) => {
    setSwitching(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoRole: role }),
      });
      if (res.ok) {
        window.dispatchEvent(new Event("f2t-auth-changed"));
        await onAuthUpdated();
      }
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-14">
      <div className="rounded-3xl border border-amber-300 bg-white p-7 text-center shadow-sm space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
          {currentUser ? (
            <ShieldAlert className="h-7 w-7" />
          ) : (
            <Lock className="h-7 w-7" />
          )}
        </div>

        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {currentUser
              ? `${portalTitle} Restricted for ${ROLE_LABELS[currentUser.role]}`
              : `Sign In Required for ${portalTitle}`}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
            {currentUser ? (
              <>
                You are currently signed in as{" "}
                <strong>{currentUser.name}</strong> ({currentUser.role}). This portal is restricted to:{" "}
                <strong>{allowedRoles.map((r) => ROLE_LABELS[r]).join(" or ")}</strong>.
              </>
            ) : (
              <>
                Please sign in with an authorized account (
                <strong>{allowedRoles.map((r) => ROLE_LABELS[r]).join(" or ")}</strong>
                ) to access this portal.
              </>
            )}
          </p>
        </div>

        <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-left">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Quick Demo Role Switch (1-Click)
          </div>
          <div className="flex flex-wrap gap-2">
            {allowedRoles.map((role) => (
              <button
                key={role}
                type="button"
                disabled={switching}
                onClick={() => quickLogin(role)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Sign in as {ROLE_LABELS[role]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-1">
          <Link
            href="/login"
            className="text-xs font-bold text-emerald-700 underline hover:text-emerald-900"
          >
            Go to Full Sign In / Create Account Page →
          </Link>
        </div>
      </div>
    </div>
  );
}
