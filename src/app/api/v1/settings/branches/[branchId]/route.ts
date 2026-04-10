import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateBranchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  code: z.string().min(1).max(10).optional(),
  address: z.string().max(500).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email().max(200).optional().nullable(),
  principalName: z.string().max(200).optional().nullable(),
  isMainBranch: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

interface RouteContext {
  params: { branchId: string };
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const tenantId = headers().get("x-tenant-id");
  const userRole = headers().get("x-user-role");

  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  if (userRole !== "TENANT_ADMIN" && userRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const branch = await prisma.branch.findFirst({
      where: { id: params.branchId, tenantId },
    });

    if (!branch) {
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = updateBranchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updateData: Record<string, unknown> = {};

    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.code !== undefined) {
      const code = data.code.toUpperCase().replace(/\s+/g, "");
      // Check uniqueness if code is changing
      if (code !== branch.code) {
        const existing = await prisma.branch.findFirst({
          where: { tenantId, code, id: { not: params.branchId } },
        });
        if (existing) {
          return NextResponse.json(
            { error: "Branch code already exists" },
            { status: 409 }
          );
        }
      }
      updateData.code = code;
    }
    if (data.address !== undefined) updateData.address = data.address?.trim() || null;
    if (data.city !== undefined) updateData.city = data.city?.trim() || null;
    if (data.phone !== undefined) updateData.phone = data.phone?.trim() || null;
    if (data.email !== undefined) updateData.email = data.email?.trim() || null;
    if (data.principalName !== undefined) updateData.principalName = data.principalName?.trim() || null;
    if (data.isMainBranch !== undefined) updateData.isMainBranch = data.isMainBranch;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    const updated = await prisma.branch.update({
      where: { id: params.branchId },
      data: updateData,
      include: {
        _count: { select: { students: true, staff: true, classes: true } },
      },
    });

    return NextResponse.json({ branch: updated });
  } catch (error) {
    console.error("PATCH /api/v1/settings/branches/[branchId] error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const tenantId = headers().get("x-tenant-id");
  const userRole = headers().get("x-user-role");

  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  if (userRole !== "TENANT_ADMIN" && userRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const branch = await prisma.branch.findFirst({
      where: { id: params.branchId, tenantId },
      include: {
        _count: { select: { students: true, staff: true } },
      },
    });

    if (!branch) {
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
    }

    // Prevent deletion if branch has students or staff
    if (branch._count.students > 0 || branch._count.staff > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete branch: ${branch._count.students} student(s) and ${branch._count.staff} staff member(s) are still assigned. Reassign them first.`,
        },
        { status: 409 }
      );
    }

    await prisma.branch.delete({ where: { id: params.branchId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/v1/settings/branches/[branchId] error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
