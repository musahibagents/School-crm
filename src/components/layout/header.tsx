"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { Bell, ChevronDown, LogOut, KeyRound, User, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeaderProps {
  schoolCode: string;
  userName: string;
  userRole: string;
}

function derivePageTitle(pathname: string, schoolCode: string): string {
  const base = `/schools/${schoolCode}`;
  const relative = pathname.replace(base, "").replace(/^\//, "");
  const segment = relative.split("/")[0] ?? "";

  const titleMap: Record<string, string> = {
    dashboard: "Dashboard",
    students: "Students",
    staff: "Staff",
    admissions: "Admissions",
    attendance: "Attendance",
    marks: "Marks",
    academics: "Academics",
    timetable: "Timetable",
    finance: "Finance",
    leaves: "Leaves",
    notifications: "Notifications",
    ai: "AI Tools",
    settings: "Settings",
    "online-classes": "Online Classes",
    ptm: "Parent-Teacher Meeting",
    salary: "Salary",
    parent: "Parent Portal",
    "": "Dashboard",
  };

  return titleMap[segment] ?? segment
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function Header({ schoolCode, userName, userRole }: HeaderProps) {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isSignOutLoading, setIsSignOutLoading] = useState(false);

  const pageTitle = derivePageTitle(pathname, schoolCode);

  useEffect(() => {
    let cancelled = false;
    async function fetchUnread() {
      try {
        const res = await fetch(`/api/v1/notifications/unread-count`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setUnreadCount(data.count ?? 0);
      } catch {
        // silently ignore
      }
    }
    fetchUnread();
    const interval = setInterval(fetchUnread, 60_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  useEffect(() => {
    if (!dropdownOpen) return;
    function handleClick(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-user-menu]")) setDropdownOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [dropdownOpen]);

  const roleLabelMap: Record<string, string> = {
    TENANT_ADMIN: "Admin",
    PROFESSOR: "Professor",
    SUPPORT_STAFF: "Support Staff",
    PARENT: "Parent",
    SUPER_ADMIN: "Super Admin",
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white dark:bg-gray-900 border-b border-border flex items-center px-6 lg:px-8 gap-4 shrink-0">
      {/* Mobile spacer for hamburger */}
      <div className="w-10 lg:hidden shrink-0" />

      {/* Page title */}
      <h1 className="text-lg font-semibold text-foreground flex-1 truncate">
        {pageTitle}
      </h1>

      {/* Right side */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Notifications */}
        <Link
          href={`/schools/${schoolCode}/notifications`}
          className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Link>

        {/* Separator */}
        <div className="h-6 w-px bg-border" />

        {/* User dropdown */}
        <div className="relative" data-user-menu>
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-secondary transition-colors"
            aria-expanded={dropdownOpen}
            aria-haspopup="true"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold shrink-0">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:flex flex-col items-start leading-none gap-0.5">
              <span className="text-sm font-medium text-foreground max-w-[120px] truncate">
                {userName}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {roleLabelMap[userRole] ?? userRole}
              </span>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform hidden sm:block",
                dropdownOpen && "rotate-180"
              )}
            />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-border bg-white dark:bg-gray-900 p-1.5 shadow-lg z-50">
              <div className="px-3 py-2.5 mb-1">
                <p className="text-sm font-semibold text-foreground truncate">{userName}</p>
                <p className="text-xs text-muted-foreground">{roleLabelMap[userRole] ?? userRole}</p>
              </div>

              <div className="border-t border-border my-1" />

              <Link
                href={`/schools/${schoolCode}/settings`}
                className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-foreground hover:bg-secondary transition-colors"
                onClick={() => setDropdownOpen(false)}
              >
                <User className="h-4 w-4 text-muted-foreground" />
                Profile
              </Link>

              <Link
                href="/change-password"
                className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-foreground hover:bg-secondary transition-colors"
                onClick={() => setDropdownOpen(false)}
              >
                <KeyRound className="h-4 w-4 text-muted-foreground" />
                Change Password
              </Link>

              <div className="border-t border-border my-1" />

              <button
                disabled={isSignOutLoading}
                onClick={() => {
                  setIsSignOutLoading(true);
                  signOut({ callbackUrl: "/login" });
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
              >
                {isSignOutLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
