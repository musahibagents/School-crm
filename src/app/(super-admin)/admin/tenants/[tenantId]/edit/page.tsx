import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import EditTenantForm from "./_components/EditTenantForm";

export const metadata = { title: "Edit School — Super Admin" };

export default async function EditTenantPage({
  params,
}: {
  params: { tenantId: string };
}) {
  await requireRole(["SUPER_ADMIN"]);

  const tenant = await prisma.tenant.findUnique({
    where: { id: params.tenantId },
    select: {
      id: true,
      name: true,
      slug: true,
      schoolCode: true,
      subscriptionTier: true,
      subscriptionStatus: true,
      maxStudents: true,
      isActive: true,
      subscriptionExpiresAt: true,
    },
  });

  if (!tenant) notFound();

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Back Link */}
      <Link
        href={`/admin/tenants/${tenant.id}`}
        className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to School Details
      </Link>

      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">
          Edit School
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          School code and slug are read-only after creation (they&apos;re embedded in IDs).
        </p>
      </div>

      {/* Client Form */}
      <EditTenantForm
        tenant={{
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          schoolCode: tenant.schoolCode,
          subscriptionTier: tenant.subscriptionTier,
          subscriptionStatus: tenant.subscriptionStatus,
          maxStudents: tenant.maxStudents,
          isActive: tenant.isActive,
          subscriptionExpiresAt: tenant.subscriptionExpiresAt
            ? tenant.subscriptionExpiresAt.toISOString().split("T")[0]
            : "",
        }}
      />
    </div>
  );
}
