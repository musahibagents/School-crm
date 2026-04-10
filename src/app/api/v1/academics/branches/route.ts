import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";

export async function GET() {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);
    const branches = await prisma.branch.findMany({
      where: { tenantId },
      include: {
        _count: { select: { students: true, staff: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ branches });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      name?: string;
      code?: string;
      address?: string;
      city?: string;
      phone?: string;
      email?: string;
      principalName?: string;
      isMainBranch?: boolean;
    };

    if (!body.name?.trim() || !body.code?.trim()) {
      return NextResponse.json({ error: "Name and code are required" }, { status: 400 });
    }

    const code = body.code.toUpperCase().replace(/\s+/g, "");

    const existing = await prisma.branch.findFirst({ where: { tenantId, code } });
    if (existing) {
      return NextResponse.json({ error: "Branch code already exists" }, { status: 409 });
    }

    const branch = await prisma.branch.create({
      data: {
        tenantId,
        name: body.name.trim(),
        code,
        address: body.address?.trim() ?? null,
        city: body.city?.trim() ?? null,
        phone: body.phone?.trim() ?? null,
        email: body.email?.trim() ?? null,
        principalName: body.principalName?.trim() ?? null,
        isMainBranch: body.isMainBranch ?? false,
      },
      include: { _count: { select: { students: true, staff: true } } },
    });

    return NextResponse.json(branch, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Branch ID required (?id=)" }, { status: 400 });

    const branch = await prisma.branch.findFirst({ where: { id, tenantId } });
    if (!branch) return NextResponse.json({ error: "Branch not found" }, { status: 404 });

    const body = (await req.json()) as {
      name?: string;
      code?: string;
      address?: string;
      city?: string;
      phone?: string;
      email?: string;
      principalName?: string;
      isMainBranch?: boolean;
      isActive?: boolean;
    };

    const updated = await prisma.branch.update({
      where: { id },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.code ? { code: body.code.toUpperCase().replace(/\s+/g, "") } : {}),
        ...(body.address !== undefined ? { address: body.address.trim() || null } : {}),
        ...(body.city !== undefined ? { city: body.city.trim() || null } : {}),
        ...(body.phone !== undefined ? { phone: body.phone.trim() || null } : {}),
        ...(body.email !== undefined ? { email: body.email.trim() || null } : {}),
        ...(body.principalName !== undefined ? { principalName: body.principalName.trim() || null } : {}),
        ...(body.isMainBranch !== undefined ? { isMainBranch: body.isMainBranch } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
      include: { _count: { select: { students: true, staff: true } } },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Branch ID required (?id=)" }, { status: 400 });

    const branch = await prisma.branch.findFirst({ where: { id, tenantId } });
    if (!branch) return NextResponse.json({ error: "Branch not found" }, { status: 404 });

    await prisma.branch.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
