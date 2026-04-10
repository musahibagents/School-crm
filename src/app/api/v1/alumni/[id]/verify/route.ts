import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PATCH /api/v1/alumni/[id]/verify — verify alumni (TENANT_ADMIN only)
export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "TENANT_ADMIN") {
    return NextResponse.json({ error: "Forbidden: TENANT_ADMIN only" }, { status: 403 });
  }

  const { tenantId, id: adminUserId } = session.user;

  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 400 });
  }

  const alumni = await prisma.alumniProfile.findUnique({
    where: { id: params.id },
    select: { id: true, tenantId: true, isVerified: true },
  });

  if (!alumni) {
    return NextResponse.json({ error: "Alumni profile not found" }, { status: 404 });
  }

  // Tenant isolation
  if (alumni.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  if (alumni.isVerified) {
    return NextResponse.json({ error: "Alumni is already verified" }, { status: 409 });
  }

  const updated = await prisma.alumniProfile.update({
    where: { id: params.id },
    data: {
      isVerified: true,
      verifiedById: adminUserId,
      verifiedAt: new Date(),
    },
  });

  return NextResponse.json({ success: true, alumni: updated });
}

// DELETE /api/v1/alumni/[id]/verify — reject (delete) an unverified alumni profile
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "TENANT_ADMIN") {
    return NextResponse.json({ error: "Forbidden: TENANT_ADMIN only" }, { status: 403 });
  }

  const { tenantId } = session.user;

  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 400 });
  }

  const alumni = await prisma.alumniProfile.findUnique({
    where: { id: params.id },
    select: { id: true, tenantId: true },
  });

  if (!alumni) {
    return NextResponse.json({ error: "Alumni profile not found" }, { status: 404 });
  }

  if (alumni.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  await prisma.alumniProfile.delete({ where: { id: params.id } });

  return NextResponse.json({ success: true });
}
