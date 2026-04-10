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

    const subjects = await prisma.subject.findMany({
      where: {
        tenantId,
        ...(classId ? { classId } : {}),
      },
      include: {
        class: { select: { id: true, name: true } },
        subjectAssignments: {
          include: {
            staffProfile: {
              include: { user: { select: { id: true, name: true } } },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ subjects });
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
      code?: string;
      maxMarks?: number;
      passingMarks?: number;
      isElective?: boolean;
    };

    if (!body.classId || !body.name?.trim() || !body.code?.trim()) {
      return NextResponse.json({ error: "classId, name, and code are required" }, { status: 400 });
    }

    // Verify class belongs to this tenant
    const cls = await prisma.class.findFirst({ where: { id: body.classId, tenantId } });
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    const existing = await prisma.subject.findUnique({
      where: { classId_code: { classId: body.classId, code: body.code.trim().toUpperCase() } },
    });
    if (existing) {
      return NextResponse.json({ error: "Subject code already exists for this class" }, { status: 409 });
    }

    const subject = await prisma.subject.create({
      data: {
        tenantId,
        classId: body.classId,
        name: body.name.trim(),
        code: body.code.trim().toUpperCase(),
        maxMarks: body.maxMarks ?? 100,
        passingMarks: body.passingMarks ?? 35,
        isElective: body.isElective ?? false,
      },
      include: {
        class: { select: { id: true, name: true } },
        subjectAssignments: true,
      },
    });

    return NextResponse.json(subject, { status: 201 });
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
    if (!id) return NextResponse.json({ error: "Subject ID required (?id=)" }, { status: 400 });

    const body = (await req.json()) as {
      name?: string;
      code?: string;
      maxMarks?: number;
      passingMarks?: number;
      isElective?: boolean;
    };

    // Verify subject belongs to this tenant
    const existing = await prisma.subject.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

    const subject = await prisma.subject.update({
      where: { id },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.code ? { code: body.code.trim().toUpperCase() } : {}),
        ...(body.maxMarks !== undefined ? { maxMarks: body.maxMarks } : {}),
        ...(body.passingMarks !== undefined ? { passingMarks: body.passingMarks } : {}),
        ...(body.isElective !== undefined ? { isElective: body.isElective } : {}),
      },
      include: {
        class: { select: { id: true, name: true } },
        subjectAssignments: {
          include: { staffProfile: { include: { user: { select: { id: true, name: true } } } } },
        },
      },
    });

    return NextResponse.json(subject);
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
    if (!id) return NextResponse.json({ error: "Subject ID required (?id=)" }, { status: 400 });

    const subject = await prisma.subject.findFirst({ where: { id, tenantId } });
    if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

    await prisma.subject.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
