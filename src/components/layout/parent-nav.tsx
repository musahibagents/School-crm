"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { Bell, ChevronDown, LogOut, KeyRound, User, GraduationCap, Wallet, CalendarClock, Video, Menu, X, Loader2, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

interface ParentNavProps {
  schoolCode: string;
  schoolName: string;
  userName: string;
}

interface NavLink {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface UnreadCountResponse {
  count: number;
}

export function ParentNav({ schoolCode, schoolName, userName }: ParentNavProps) {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSignOutLoading, setIsSignOutLoading] = useState(false);

  const base = `/schools/${schoolCode}/parent`;

  const navLinks: NavLink[] = [
    { label: "My Children", href: `${base}/dashboard`, icon: GraduationCap },
    { label: "Fees", href: `${base}/fees`, icon: Wallet },
    { label: "Messages", href: `${base}/messages`, icon: MessageSquare },
    { label: "Notifications", href: `${base}/notifications`, icon: Bell },
    { label: "Online Classes", href: `${base}/online-classes`, icon: Video },
    { label: "PTM", href: `${base}/ptm`, icon: CalendarClock },
  ];

  useEffect(() => {
    let cancelled = false;
    async function fetchUnread() {
      try {
        const res = await fetch(`/api/v1/notifications/unread-count`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data: UnreadCountResponse = await res.json();
        if (!cancelled) setUnreadCount(data.count ?? 0);
      } catch {
        // silently ignore
      }
    }
    fetchUnread();
    const interval = setInterval(fetchUnread, 60_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!dropdownOpen) return;
    function handleClick(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-user-menu]")) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [dropdownOpen]);

  function isActive(href: string): boolean {
    return pathname === href || pathname.startsWith(href + "/");
  }

  return (
    <div className="sticky top-4 z-30 px-4 lg:px-8 w-full transition-all duration-300">
      <header className="h-16 glass rounded-2xl flex items-center px-4 lg:px-6 gap-4 shadow-sm border border-white/20 dark:border-white/10 relative overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute inset-0 bg-gradient-to-r from-green-500/5 to-transparent pointer-events-none rounded-2xl" />

        {/* School branding */}
        <div className="flex items-center gap-3 shrink-0 z-10">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent-foreground text-primary-foreground text-lg font-display font-extrabold shadow-lg shrink-0 group hover:scale-105 transition-transform duration-300">
            {schoolName.charAt(0).toUpperCase()}
          </div>
          <div className="hidden sm:flex flex-col">
            <span className="text-base font-bold text-foreground drop-shadow-sm truncate">{schoolName}</span>
            <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground/80">Parent Portal</span>
          </div>
        </div>

        {/* Desktop navigation */}
        <nav className="hidden lg:flex items-center gap-2 flex-1 justify-center z-10">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-foreground/80 hover:bg-white/50 dark:hover:bg-white/10 hover:text-primary"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0 transition-transform", active && "scale-110")} />
                <span className="tracking-wide">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex-1 lg:hidden" />

        {/* Right actions */}
        <div className="flex items-center gap-3 shrink-0 z-10">
          {/* Notification bell */}
          <Link
            href={`${base}/notifications`}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/50 dark:bg-black/20 text-muted-foreground hover:text-primary hover:bg-white/80 dark:hover:bg-black/40 transition-all shadow-sm border border-white/40 dark:border-white/10 group"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5 group-hover:scale-110 transition-transform duration-200" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-destructive border-2 border-background px-1 text-[10px] font-bold text-destructive-foreground leading-none animate-pulse">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>

          {/* User dropdown */}
          <div className="relative" data-user-menu>
            <button
              onClick={() => setDropdownOpen((v) => !v)}
              className="hidden sm:flex items-center gap-3 rounded-xl pl-2 pr-3 py-1.5 bg-white/50 dark:bg-black/20 hover:bg-white/80 dark:hover:bg-black/40 border border-white/40 dark:border-white/10 shadow-sm transition-all active:scale-95"
              aria-expanded={dropdownOpen}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-green-500 to-emerald-700 text-white text-sm font-bold shrink-0 shadow-inner">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col items-start leading-none gap-1">
                <span className="text-sm font-bold text-foreground max-w-[120px] truncate">
                  {userName}
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground/80">
                  GUARDIAN
                </span>
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-muted-foreground transition-transform duration-300",
                  dropdownOpen && "rotate-180 text-primary"
                )}
              />
            </button>
            <button
              onClick={() => setDropdownOpen((v) => !v)}
              className="sm:hidden flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-green-500 to-emerald-700 text-white text-sm font-bold shadow-md"
              aria-expanded={dropdownOpen}
            >
              {userName.charAt(0).toUpperCase()}
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 top-[calc(100%+0.5rem)] mt-2 w-64 rounded-2xl border border-white/20 bg-background/80 backdrop-blur-xl p-2 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200">
                <div className="px-4 py-3 mb-1 bg-muted/50 rounded-xl">
                  <p className="text-sm font-bold text-foreground truncate">{userName}</p>
                  <p className="text-xs font-semibold text-primary uppercase tracking-wider">Parent / Guardian</p>
                </div>

                <Link
                  href={`${base}/profile`}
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

          {/* Mobile hamburger */}
          <button
            className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl bg-white/50 border border-white/40 shadow-sm text-foreground hover:bg-white/80 transition-all"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile navigation dropdown */}
      {mobileMenuOpen && (
        <nav className="lg:hidden mt-2 p-2 rounded-2xl glass border border-white/20 shadow-lg space-y-1 animate-in slide-in-from-top-2">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all relative",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-foreground/80 hover:bg-white/50"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0 transition-transform", active && "scale-110")} />
                {link.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
