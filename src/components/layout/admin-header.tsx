"use client";

import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, LogOut, KeyRound, User, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminHeaderProps {
  userName: string;
}

function deriveAdminPageTitle(pathname: string): string {
  const segment = pathname.replace("/admin/", "").split("/")[0] ?? "";
  const titleMap: Record<string, string> = {
    dashboard: "Platform Overview",
    tenants: "Schools",
    billing: "Billing",
    analytics: "Analytics",
    "": "Dashboard",
  };
  return titleMap[segment] ?? segment
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function AdminHeader({ userName }: AdminHeaderProps) {
  const pathname = usePathname();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isSignOutLoading, setIsSignOutLoading] = useState(false);

  const pageTitle = deriveAdminPageTitle(pathname);

  return (
    <div className="sticky top-4 z-30 px-4 lg:px-8 w-full transition-all duration-300">
      <header className="h-16 glass rounded-2xl flex items-center px-4 lg:px-6 gap-4 shadow-sm border border-white/20 dark:border-white/10 relative overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute inset-0 bg-gradient-to-r from-amber-500/5 to-transparent pointer-events-none rounded-2xl" />

        {/* Spacer for mobile hamburger */}
        <div className="w-10 lg:hidden shrink-0" />

        {/* Page title */}
        <h1 className="text-xl font-display font-semibold text-foreground flex-1 truncate drop-shadow-sm tracking-tight z-10">
          {pageTitle}
        </h1>

        {/* User dropdown */}
        <div
          className="relative shrink-0 z-10"
          data-user-menu
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setDropdownOpen(false);
          }}
        >
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-3 rounded-xl pl-2 pr-3 py-1.5 bg-white/50 dark:bg-black/20 hover:bg-white/80 dark:hover:bg-black/40 border border-white/40 dark:border-white/10 shadow-sm transition-all active:scale-95"
            aria-expanded={dropdownOpen}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gray-800 to-black text-white text-sm font-bold shrink-0 shadow-inner">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:flex flex-col items-start leading-none gap-1">
              <span className="text-sm font-bold text-foreground max-w-[120px] truncate">
                {userName}
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground/80">
                SUPER ADMIN
              </span>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform duration-300 hidden sm:block",
                dropdownOpen && "rotate-180 text-primary"
              )}
            />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-[calc(100%+0.5rem)] mt-2 w-64 rounded-2xl border border-white/20 bg-background/80 backdrop-blur-xl p-2 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200">
              <div className="px-4 py-3 mb-1 bg-muted/50 rounded-xl">
                <p className="text-sm font-bold text-foreground truncate">{userName}</p>
                <p className="text-xs font-semibold text-primary uppercase tracking-wider">Super Admin</p>
              </div>

              <Link
                href="/admin/profile"
                className="flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium text-foreground hover:bg-white/60 dark:hover:bg-black/40 hover:text-primary transition-all cursor-pointer"
                onClick={() => setDropdownOpen(false)}
              >
                <User className="h-4 w-4" />
                My Profile
              </Link>

              <Link
                href="/change-password"
                className="flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium text-foreground hover:bg-white/60 dark:hover:bg-black/40 hover:text-primary transition-all cursor-pointer"
                onClick={() => setDropdownOpen(false)}
              >
                <KeyRound className="h-4 w-4" />
                Change Password
              </Link>

              <div className="border-t border-border mt-1 pt-1">
                <button
                  disabled={isSignOutLoading}
                  onClick={() => {
                    setIsSignOutLoading(true);
                    signOut({ callbackUrl: "/login" });
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-bold text-destructive hover:bg-destructive/10 transition-all cursor-pointer group"
                >
                  {isSignOutLoading ? (
                     <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                     <LogOut className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                  )}
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </header>
    </div>
  );
}
