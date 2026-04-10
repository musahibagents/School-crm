import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const patchTenantSchema = z.object({
  name: z.string().min(2).optional(),
  subscriptionTier: z.enum(["BASIC", "STANDARD", "PREMIUM"]).optional(),
  subscriptionStatus: z.enum(["ACTIVE", "TRIAL", "PAST_DUE", "SUSPENDED", "CANCELLED"]).optional(),
  isActive: z.boolean().optional(),
  subscriptionExpiresAt: z.string().datetime().optional(),
  maxStudents: z.number().int().positive().optional(),
});

// GET /api/v1/admin/tenants/[tenantId] — fetch tenant detail
export async function GET(
  _req: NextRequest,
  { params }: { params: { tenantId: string } }
) {
  await requireRole(["SUPER_ADMIN"]);

  const tenant = await prisma.tenant.findUnique({
    where: { id: params.tenantId },
    select: {
      id: true,
      name: true,
      slug: true,
      schoolCode: true,
      phone: true,
      email: true,
      address: true,
      city: true,
      state: true,
      pincode: true,
      subscriptionTier: true,
      subscriptionStatus: true,
      subscriptionExpiresAt: true,
      maxStudents: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      branches: {
        select: {
          id: true,
          name: true,
          code: true,
          city: true,
          isMainBranch: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { isMainBranch: "desc" },
      },
      subscriptionLogs: {
        select: {
          id: true,
          action: true,
          tier: true,
          amount: true,
          performedBy: true,
          notes: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      _count: {
        select: {
          students: true,
          users: true,
          branches: true,
        },
      },
    },
  });

  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  return NextResponse.json({ tenant });
}

// PATCH /api/v1/admin/tenants/[tenantId] — update tier / status / name
export async function PATCH(
  req: NextRequest,
  { params }: { params: { tenantId: string } }
) {
  const session = await requireRole(["SUPER_ADMIN"]);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = patchTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { subscriptionExpiresAt, ...rest } = parsed.data;

  // Build update payload
  const updateData: Record<string, unknown> = { ...rest };
  if (subscriptionExpiresAt) {
    updateData.subscriptionExpiresAt = new Date(subscriptionExpiresAt);
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const existing = await prisma.tenant.findUnique({
    where: { id: params.tenantId },
    select: { id: true, subscriptionStatus: true, subscriptionTier: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const statusChanged =
    rest.subscriptionStatus !== undefined &&
    rest.subscriptionStatus !== existing.subscriptionStatus;
  const tierChanged =
    rest.subscriptionTier !== undefined &&
    rest.subscriptionTier !== existing.subscriptionTier;

  const newTier = rest.subscriptionTier ?? existing.subscriptionTier;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ops: any[] = [
    prisma.tenant.update({
      where: { id: params.tenantId },
      data: updateData,
      select: {
        id: true,
        name: true,
        slug: true,
        schoolCode: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        isActive: true,
        updatedAt: true,
      },
    }),
  ];

  if (statusChanged || tierChanged) {
    const action = tierChanged
      ? `TIER_CHANGED_TO_${newTier}`
      : `STATUS_CHANGED_TO_${rest.subscriptionStatus}`;
    ops.push(
      prisma.subscriptionLog.create({
        data: {
          tenantId: params.tenantId,
          action,
          tier: newTier as "BASIC" | "STANDARD" | "PREMIUM" | "ENTERPRISE",
          amount: 0,
          performedBy: session.user.uniqueId,
          notes: `Updated by Super Admin`,
        },
      })
    );
  }

  const [tenant] = await prisma.$transaction(ops);

  return NextResponse.json({ tenant });
}
