import { requireSession } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { AdminHeader } from "@/components/layout/admin-header";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default async function AdminLayout({ children }: AdminLayoutProps) {
  const session = await requireSession();
  const { role, name, uniqueId } = session.user;

  // Only Super Admin can access this layout
  if (role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  const userName = name ?? uniqueId ?? "Super Admin";

  return (
    <div className="flex h-screen bg-background relative overflow-hidden">
      {/* Super Admin aesthetic dynamic lighting (gold/indigo mixture) */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/15 rounded-full mix-blend-multiply filter blur-[100px] opacity-60 animate-blob pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-amber-500/10 rounded-full mix-blend-multiply filter blur-[150px] opacity-50 animate-blob animation-delay-2000 pointer-events-none" />

      <AdminSidebar
        userName={userName}
        userUniqueId={uniqueId ?? ""}
      />

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden relative z-10">
        <AdminHeader userName={userName} />
        <main className="flex-1 overflow-y-auto px-4 lg:px-8 pt-4 pb-8 custom-scrollbar">
          {children}
        </main>
      </div>
    </div>
  );
}
