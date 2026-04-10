import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { SettingsTabs } from "./_components/SettingsTabs";

interface Props {
  params: { schoolCode: string };
}

export default async function SettingsPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const { tenantId } = session.user;

  if (!tenantId) redirect("/login");

  const [tenant, academicYears, branches] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        schoolCode: true,
        logo: true,
        phone: true,
        email: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
        gstin: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        subscriptionExpiresAt: true,
        maxStudents: true,
        createdAt: true,
      },
    }),
    prisma.academicYear.findMany({
      where: { tenantId },
      orderBy: { startDate: "desc" },
      include: {
        _count: { select: { classes: true, exams: true } },
      },
    }),
    prisma.branch.findMany({
      where: { tenantId },
      include: {
        _count: { select: { students: true, staff: true, classes: true } },
      },
      orderBy: [{ isMainBranch: "desc" }, { createdAt: "asc" }],
    }),
  ]);

  if (!tenant) redirect("/login");

  // Serialize dates for client components
  const serializedTenant = {
    ...tenant,
    subscriptionExpiresAt: tenant.subscriptionExpiresAt?.toISOString() ?? null,
    createdAt: tenant.createdAt.toISOString(),
  };

  const serializedYears = academicYears.map((y) => ({
    ...y,
    startDate: y.startDate.toISOString(),
    endDate: y.endDate.toISOString(),
    createdAt: y.createdAt.toISOString(),
  }));

  const serializedBranches = branches.map((b) => ({
    ...b,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">School Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your school profile, academic configuration, branches, and notifications.
        </p>
      </div>

      <SettingsTabs
        tenant={serializedTenant}
        academicYears={serializedYears}
        branches={serializedBranches}
        schoolCode={params.schoolCode}
      />
    </div>
  );
}
