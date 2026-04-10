import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";
import type { ExamType } from "@prisma/client";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const academicYearId = searchParams.get("academicYearId");
    const branchId = searchParams.get("branchId");

    const exams = await prisma.exam.findMany({
      where: {
        tenantId,
        ...(academicYearId ? { academicYearId } : {}),
        ...(branchId ? { branchId } : {}),
      },
      include: {
        branch: { select: { id: true, name: true } },
        academicYear: { select: { id: true, name: true } },
        _count: { select: { marks: true, questionPapers: true } },
      },
      orderBy: { startDate: "desc" },
    });

    return NextResponse.json({ exams });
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
      name?: string;
      examType?: ExamType;
      startDate?: string;
      endDate?: string;
      branchId?: string;
      academicYearId?: string;
    };

    if (!body.name?.trim() || !body.examType || !body.startDate || !body.endDate || !body.branchId || !body.academicYearId) {
      return NextResponse.json(
        { error: "name, examType, startDate, endDate, branchId, and academicYearId are required" },
        { status: 400 }
      );
    }

    const exam = await prisma.exam.create({
      data: {
        tenantId,
        name: body.name.trim(),
        examType: body.examType,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        branchId: body.branchId,
        academicYearId: body.academicYearId,
      },
    });

    return NextResponse.json(exam, { status: 201 });
  } catch (err) {
    console.error("[Exams POST]", err);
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
    if (!id) return NextResponse.json({ error: "id query param required" }, { status: 400 });

    const existing = await prisma.exam.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    const body = (await req.json()) as {
      name?: string;
      examType?: ExamType;
      startDate?: string;
      endDate?: string;
      isPublished?: boolean;
    };

    const updated = await prisma.exam.update({
      where: { id },
      data: {
        ...(body.name?.trim() ? { name: body.name.trim() } : {}),
        ...(body.examType ? { examType: body.examType } : {}),
        ...(body.startDate ? { startDate: new Date(body.startDate) } : {}),
        ...(body.endDate ? { endDate: new Date(body.endDate) } : {}),
        ...(typeof body.isPublished === "boolean" ? { isPublished: body.isPublished } : {}),
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[Exams PATCH]", err);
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
    if (!id) return NextResponse.json({ error: "id query param required" }, { status: 400 });

    const existing = await prisma.exam.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { marks: true } } },
    });
    if (!existing) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

    if (existing._count.marks > 0) {
      return NextResponse.json(
        { error: "Cannot delete exam with marks. Remove marks first." },
        { status: 409 }
      );
    }

    await prisma.exam.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Exams DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
