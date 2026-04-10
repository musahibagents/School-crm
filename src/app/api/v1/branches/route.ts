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
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(branches);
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
      phone?: string;
    };

    if (!body.name?.trim() || !body.code?.trim()) {
      return NextResponse.json({ error: "Name and code are required" }, { status: 400 });
    }

    const code = body.code.toUpperCase().replace(/\s+/g, "");

    const existing = await prisma.branch.findFirst({
      where: { tenantId, code },
    });
    if (existing) {
      return NextResponse.json({ error: "Branch code already exists" }, { status: 409 });
    }

    const branch = await prisma.branch.create({
      data: {
        tenantId,
        name: body.name.trim(),
        code,
        address: body.address?.trim() ?? null,
        phone: body.phone?.trim() ?? null,
      },
    });

    return NextResponse.json(branch, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
