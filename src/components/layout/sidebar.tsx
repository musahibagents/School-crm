"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import {
  LayoutDashboard,
  UserCheck,
  ClipboardList,
  Calendar,
  BookOpen,
  Clock,
  Wallet,
  Bell,
  Sparkles,
  Settings,
  LogOut,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  UserCog,
  GraduationCap,
  Video,
  CalendarClock,
  Receipt,
  MessageSquare,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@prisma/client";

interface SidebarProps {
  schoolCode: string;
  schoolName: string;
  role: UserRole;
  userName: string;
  userUniqueId: string;
}

interface NavSubItem {
  label: string;
  href: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  subItems?: NavSubItem[];
}

function buildNavItems(role: UserRole, sc: string): NavItem[] {
  const base = `/schools/${sc}`;

  if (role === "TENANT_ADMIN") {
    return [
      { label: "Dashboard", href: `${base}/dashboard`, icon: LayoutDashboard },
      { label: "Students", href: `${base}/students`, icon: GraduationCap },
      { label: "Staff", href: `${base}/staff`, icon: UserCog },
      { label: "Admissions", href: `${base}/admissions`, icon: ClipboardList },
      { label: "Attendance", href: `${base}/attendance`, icon: UserCheck },
      { label: "Marks", href: `${base}/marks`, icon: BookOpen },
      { label: "Timetable", href: `${base}/timetable`, icon: Clock },
      {
        label: "Finance",
        href: `${base}/finance/fees`,
        icon: Wallet,
        subItems: [
          { label: "Fees", href: `${base}/finance/fees` },
          { label: "Salary", href: `${base}/finance/salary` },
          { label: "Reports", href: `${base}/finance/reports` },
        ],
      },
      { label: "Leaves", href: `${base}/leaves`, icon: Calendar },
      { label: "Messages", href: `${base}/messages`, icon: MessageSquare },
      { label: "Circulars", href: `${base}/circulars`, icon: FileText },
      { label: "Notifications", href: `${base}/notifications`, icon: Bell },
      {
        label: "AI Tools",
        href: `${base}/ai/question-paper`,
        icon: Sparkles,
        subItems: [
          { label: "Question Paper", href: `${base}/ai/question-paper` },
        ],
      },
      { label: "Settings", href: `${base}/settings`, icon: Settings },
    ];
  }

  if (role === "PROFESSOR") {
    return [
      { label: "Dashboard", href: `${base}/dashboard`, icon: LayoutDashboard },
      { label: "My Timetable", href: `${base}/timetable`, icon: Clock },
      { label: "Attendance", href: `${base}/attendance`, icon: UserCheck },
      { label: "Marks", href: `${base}/marks`, icon: BookOpen },
      { label: "Leaves", href: `${base}/leaves`, icon: Calendar },
      { label: "Question Paper", href: `${base}/ai/question-paper`, icon: Sparkles },
      { label: "Messages", href: `${base}/messages`, icon: MessageSquare },
      { label: "Circulars", href: `${base}/circulars`, icon: FileText },
      { label: "Online Classes", href: `${base}/online-classes`, icon: Video },
      { label: "PTM", href: `${base}/ptm`, icon: CalendarClock },
    ];
  }

  if (role === "SUPPORT_STAFF") {
    return [
      { label: "Dashboard", href: `${base}/dashboard`, icon: LayoutDashboard },
      { label: "My Attendance", href: `${base}/attendance/self`, icon: UserCheck },
      { label: "Leaves", href: `${base}/leaves`, icon: Calendar },
      { label: "Salary", href: `${base}/salary`, icon: Receipt },
      { label: "Notifications", href: `${base}/notifications`, icon: Bell },
    ];
  }

  return [];
}

export function Sidebar({ schoolCode, schoolName, role, userName, userUniqueId }: SidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const navItems = buildNavItems(role, schoolCode);

  function toggleExpanded(label: string) {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  function isActive(href: string): boolean {
    return pathname === href || pathname.startsWith(href + "/");
  }

  function isGroupActive(item: NavItem): boolean {
    if (isActive(item.href)) return true;
    return item.subItems?.some((sub) => isActive(sub.href)) ?? false;
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900 border-r border-border">
      {/* School identity */}
      <div className="flex items-center gap-3 px-5 h-16 border-b border-border shrink-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-bold shrink-0">
          {schoolName.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{schoolName}</p>
          <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{schoolCode}</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 custom-scrollbar">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isGroupActive(item);
          const expanded = expandedItems.has(item.label) || active;

          if (item.subItems && item.subItems.length > 0) {
            return (
              <div key={item.label}>
                <button
                  onClick={() => toggleExpanded(item.label)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">{item.label}</span>
                  {expanded ? (
                    <ChevronDown className="h-4 w-4 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  )}
                </button>
                {expanded && (
                  <div className="ml-4 pl-3 border-l border-border mt-1 space-y-0.5">
                    {item.subItems.map((sub) => {
                      const subActive = isActive(sub.href);
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "block rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                            subActive
                              ? "text-primary bg-primary/5"
                              : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                          )}
                        >
                          {sub.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User section at bottom */}
      <div className="border-t border-border px-3 py-3 shrink-0">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground truncate">{userName}</p>
            <p className="text-[10px] text-muted-foreground font-medium">{userUniqueId}</p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile hamburger */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 rounded-lg p-2 bg-white border border-border shadow-sm"
        onClick={() => setMobileOpen((v) => !v)}
        aria-label="Toggle sidebar"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[260px] transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop spacer */}
      <div className="hidden lg:block w-[260px] shrink-0" />
    </>
  );
}
