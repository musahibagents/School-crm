import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const classId = searchParams.get("classId");
    if (!classId) return NextResponse.json({ error: "classId is required" }, { status: 400 });

    // Verify class belongs to this tenant
    const cls = await prisma.class.findFirst({ where: { id: classId, tenantId } });
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    const sections = await prisma.section.findMany({
      where: { classId },
      include: {
        _count: { select: { students: true } },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ sections });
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
      classId?: string;
      name?: string;
      maxStrength?: number;
    };

    if (!body.classId || !body.name?.trim()) {
      return NextResponse.json({ error: "classId and name are required" }, { status: 400 });
    }

    // Verify class belongs to this tenant
    const cls = await prisma.class.findFirst({ where: { id: body.classId, tenantId } });
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    const existing = await prisma.section.findUnique({
      where: { classId_name: { classId: body.classId, name: body.name.trim().toUpperCase() } },
    });
    if (existing) {
      return NextResponse.json({ error: "Section already exists" }, { status: 409 });
    }

    const section = await prisma.section.create({
      data: {
        classId: body.classId,
        name: body.name.trim().toUpperCase(),
        maxStrength: body.maxStrength ?? 40,
      },
      include: { _count: { select: { students: true } } },
    });

    return NextResponse.json(section, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
