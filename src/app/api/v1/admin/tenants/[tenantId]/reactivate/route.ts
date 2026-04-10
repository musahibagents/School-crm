import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

// POST /api/v1/admin/tenants/[tenantId]/reactivate — reactivate a suspended tenant
export async function POST(
  _req: NextRequest,
  { params }: { params: { tenantId: string } }
) {
  const session = await requireRole(["SUPER_ADMIN"]);

  const tenant = await prisma.tenant.findUnique({
    where: { id: params.tenantId },
    select: { id: true, subscriptionStatus: true, subscriptionTier: true },
  });

  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  if (tenant.subscriptionStatus === "ACTIVE") {
    return NextResponse.json(
      { error: "Tenant is already active" },
      { status: 400 }
    );
  }

  if (tenant.subscriptionStatus === "CANCELLED") {
    return NextResponse.json(
      { error: "Cannot reactivate a cancelled tenant. Create a new subscription." },
      { status: 400 }
    );
  }

  const [updated] = await prisma.$transaction([
    prisma.tenant.update({
      where: { id: params.tenantId },
      data: { subscriptionStatus: "ACTIVE", isActive: true },
      select: {
        id: true,
        name: true,
        subscriptionStatus: true,
        updatedAt: true,
      },
    }),
    prisma.subscriptionLog.create({
      data: {
        tenantId: params.tenantId,
        action: "REACTIVATED",
        tier: tenant.subscriptionTier,
        amount: 0,
        performedBy: session.user.uniqueId,
        notes: "Tenant reactivated by Super Admin",
      },
    }),
  ]);

  return NextResponse.json({ tenant: updated });
}
