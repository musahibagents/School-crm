import { requireSession } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import type { UserRole } from "@prisma/client";

interface SchoolLayoutProps {
  children: React.ReactNode;
  params: { schoolCode: string };
}

const ALLOWED_ROLES: UserRole[] = ["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"];

export default async function SchoolLayout({ children, params }: SchoolLayoutProps) {
  const session = await requireSession();
  const { role, tenantSlug, name, uniqueId } = session.user;

  if (role === "PARENT") {
    redirect(`/schools/${params.schoolCode}/parent/dashboard`);
  }
  if (role === "SUPER_ADMIN") {
    redirect("/admin/dashboard");
  }
  if (!ALLOWED_ROLES.includes(role)) {
    redirect("/login");
  }

  let schoolName = tenantSlug ?? params.schoolCode;
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { slug: params.schoolCode },
      select: { name: true },
    });
    if (tenant?.name) {
      schoolName = tenant.name;
    }
  } catch {
    // fallback gracefully
  }

  const userName = name ?? uniqueId ?? "User";

  return (
    <div className="flex h-screen bg-background">
      <Sidebar
        schoolCode={params.schoolCode}
        schoolName={schoolName}
        role={role}
        userName={userName}
        userUniqueId={uniqueId ?? ""}
      />

      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <Header
          schoolCode={params.schoolCode}
          userName={userName}
          userRole={role}
        />
        <main className="flex-1 overflow-y-auto p-6 lg:p-8 custom-scrollbar">
          {children}
        </main>
      </div>
    </div>
  );
}
