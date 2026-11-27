"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Sprout,
  ShoppingBasket,
  Truck,
  Navigation,
  Cpu,
  LayoutDashboard,
  LogIn,
  LogOut,
  UserCircle2,
} from "lucide-react";
import { UserAccount, UserRole } from "@/lib/types";

const NAV_ITEMS: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[] | "ALL";
}[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, roles: "ALL" },
  {
    href: "/farmer",
    label: "Farmer Portal",
    icon: Sprout,
    roles: ["FARMER", "ADMIN"],
  },
  {
    href: "/market",
    label: "Direct Market",
    icon: ShoppingBasket,
    roles: ["CONSUMER", "ADMIN"],
  },
  {
    href: "/logistics",
    label: "Logistics & Hubs",
    icon: Truck,
    roles: ["LOGISTICS", "ADMIN"],
  },
  {
    href: "/track",
    label: "Live Tracking",
    icon: Navigation,
    roles: ["CONSUMER", "LOGISTICS", "ADMIN"],
  },
  {
    href: "/supervisor",
    label: "Admin & VIKI",
    icon: Cpu,
    roles: ["ADMIN"],
  },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserAccount | null>(null);

  const loadUser = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { currentUser?: UserAccount | null };
      setUser(data.currentUser ?? null);
    } catch {
      // Ignore silent nav refresh errors
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadUser();
    }, 0);
    const handler = () => {
      void loadUser();
    };
    window.addEventListener("f2t-auth-changed", handler);
    return () => {
      clearTimeout(id);
      window.removeEventListener("f2t-auth-changed", handler);
    };
  }, [loadUser, pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.dispatchEvent(new Event("f2t-auth-changed"));
    router.push("/login");
    router.refresh();
  };

  const visibleLinks = NAV_ITEMS.filter((item) => {
    if (item.roles === "ALL") return true;
    if (!user) return false;
    return item.roles.includes(user.role);
  });

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white font-bold shadow-sm group-hover:bg-emerald-800 transition-colors">
            F2T
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-emerald-950">
              Farm-to-Table &amp; Transformation
            </div>
            <div className="text-[11px] font-medium text-emerald-700/80">
              Decentralized Sri Lanka Agri-AI Network
            </div>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5">
          {visibleLinks.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-all ${
                  active
                    ? item.href === "/supervisor"
                      ? "bg-slate-900 text-emerald-300 shadow-sm"
                      : "bg-emerald-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                title="Switch Role Account"
              >
                <UserCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                <span className="max-w-[130px] truncate">{user.name}</span>
                <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In / Switch Role</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
