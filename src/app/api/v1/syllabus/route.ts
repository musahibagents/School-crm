import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const subjectId = searchParams.get("subjectId");

    if (!subjectId) {
      return NextResponse.json({ error: "subjectId is required" }, { status: 400 });
    }

    // Verify subject belongs to tenant
    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, tenantId },
      select: { id: true, name: true, code: true, class: { select: { id: true, name: true } } },
    });
    if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

    const items = await prisma.syllabusItem.findMany({
      where: { subjectId },
      orderBy: { order: "asc" },
    });

    return NextResponse.json({ subject, items });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireSession();
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      subjectId?: string;
      unit?: number;
      title?: string;
      description?: string;
      estimatedHours?: number;
      order?: number;
    };

    if (!body.subjectId || !body.title?.trim() || body.unit === undefined) {
      return NextResponse.json({ error: "subjectId, unit, and title are required" }, { status: 400 });
    }

    // Verify subject
    const subject = await prisma.subject.findFirst({ where: { id: body.subjectId, tenantId } });
    if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

    // Auto-order if not provided
    const maxOrder = await prisma.syllabusItem.findFirst({
      where: { subjectId: body.subjectId },
      orderBy: { order: "desc" },
      select: { order: true },
    });

    const item = await prisma.syllabusItem.create({
      data: {
        subjectId: body.subjectId,
        unit: body.unit,
        title: body.title.trim(),
        description: body.description?.trim() ?? null,
        estimatedHours: body.estimatedHours ?? null,
        order: body.order ?? (maxOrder ? maxOrder.order + 1 : 1),
      },
    });

    return NextResponse.json(item, { status: 201 });
  } catch (err) {
    console.error("[Syllabus POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireSession();
    await requireTenantAccess(tenantId);

    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const existing = await prisma.syllabusItem.findFirst({
      where: { id },
      include: { subject: { select: { tenantId: true } } },
    });
    if (!existing || existing.subject.tenantId !== tenantId) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const body = (await req.json()) as {
      title?: string;
      description?: string;
      unit?: number;
      estimatedHours?: number;
      isCompleted?: boolean;
      order?: number;
    };

    const updated = await prisma.syllabusItem.update({
      where: { id },
      data: {
        ...(body.title?.trim() ? { title: body.title.trim() } : {}),
        ...(body.description !== undefined ? { description: body.description?.trim() ?? null } : {}),
        ...(body.unit !== undefined ? { unit: body.unit } : {}),
        ...(body.estimatedHours !== undefined ? { estimatedHours: body.estimatedHours } : {}),
        ...(typeof body.isCompleted === "boolean"
          ? { isCompleted: body.isCompleted, completedAt: body.isCompleted ? new Date() : null }
          : {}),
        ...(body.order !== undefined ? { order: body.order } : {}),
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[Syllabus PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireSession();
    await requireTenantAccess(tenantId);

    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const existing = await prisma.syllabusItem.findFirst({
      where: { id },
      include: { subject: { select: { tenantId: true } } },
    });
    if (!existing || existing.subject.tenantId !== tenantId) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    await prisma.syllabusItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
