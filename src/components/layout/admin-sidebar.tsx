"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  BarChart3,
  LogOut,
  Menu,
  X,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminSidebarProps {
  userName: string;
  userUniqueId: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { label: "Platform Overview", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Schools", href: "/admin/tenants", icon: Building2 },
  { label: "Billing", href: "/admin/billing", icon: CreditCard },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
];

export function AdminSidebar({ userName, userUniqueId }: AdminSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  function isActive(href: string): boolean {
    return pathname === href || pathname.startsWith(href + "/");
  }

  const sidebarContent = (
    <div className="flex flex-col h-full glass m-4 rounded-[2rem] shadow-2xl overflow-hidden border border-white/20 dark:border-white/10 relative pb-2 backdrop-blur-2xl">
      {/* Background ambient glow inside sidebar */}
      <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-amber-500/10 to-transparent pointer-events-none" />

      {/* Admin identity header */}
      <div className="flex items-center gap-3 px-6 pt-8 pb-6 border-b border-white/10 relative z-10">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-gray-800 to-black text-white text-xl font-display font-extrabold shadow-lg shrink-0 group hover:scale-105 transition-transform duration-300">
          <ShieldAlert className="w-6 h-6 text-amber-500 group-hover:scale-110 transition-transform" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground truncate">Super Admin</p>
          <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Platform Mgmt</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-4 py-6 space-y-1 relative z-10 custom-scrollbar">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-all group mb-1",
                active
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                  : "text-foreground/80 hover:bg-white/40 dark:hover:bg-white/5 hover:text-primary"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0 transition-transform group-hover:scale-110", active && "text-primary-foreground")} />
              <span className="tracking-wide">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: rgba(150, 150, 150, 0.3);
          border-radius: 10px;
        }
      `}</style>
    </div>
  );

  return (
    <>
      <button
        className="lg:hidden fixed top-4 left-4 z-50 rounded-xl p-2.5 glass border border-white/20 shadow-sm"
        onClick={() => setMobileOpen((v) => !v)}
        aria-label="Toggle sidebar"
      >
        {mobileOpen ? <X className="h-5 w-5 text-foreground" /> : <Menu className="h-5 w-5 text-foreground" />}
      </button>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-background/80 backdrop-blur-sm transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[280px] transition-transform duration-300 ease-[cubic-bezier(0.2,1,0.2,1)] lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop spacer */}
      <div className="hidden lg:block w-[280px] shrink-0" />
    </>
  );
}
