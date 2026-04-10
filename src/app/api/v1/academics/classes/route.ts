import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";
import type { BoardType } from "@prisma/client";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const academicYearId = searchParams.get("academicYearId");
    const branchId = searchParams.get("branchId");

    const classes = await prisma.class.findMany({
      where: {
        tenantId,
        ...(academicYearId ? { academicYearId } : {}),
        ...(branchId ? { branchId } : {}),
      },
      include: {
        sections: { orderBy: { name: "asc" } },
        academicYear: { select: { id: true, name: true, isCurrent: true } },
      },
      orderBy: { numericGrade: "asc" },
    });

    return NextResponse.json({ classes });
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
      numericGrade?: number;
      boardType?: BoardType;
      branchId?: string;
      academicYearId?: string;
    };

    if (!body.name?.trim() || !body.numericGrade || !body.boardType || !body.branchId || !body.academicYearId) {
      return NextResponse.json(
        { error: "name, numericGrade, boardType, branchId, and academicYearId are required" },
        { status: 400 }
      );
    }

    const existing = await prisma.class.findUnique({
      where: {
        branchId_academicYearId_numericGrade: {
          branchId: body.branchId,
          academicYearId: body.academicYearId,
          numericGrade: body.numericGrade,
        },
      },
    });
    if (existing) {
      return NextResponse.json({ error: "Class already exists for this branch/year/grade" }, { status: 409 });
    }

    const cls = await prisma.class.create({
      data: {
        tenantId,
        branchId: body.branchId,
        academicYearId: body.academicYearId,
        name: body.name.trim(),
        numericGrade: body.numericGrade,
        boardType: body.boardType,
      },
      include: {
        sections: true,
        academicYear: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(cls, { status: 201 });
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
    if (!id) return NextResponse.json({ error: "Class ID required (?id=)" }, { status: 400 });

    const cls = await prisma.class.findFirst({ where: { id, tenantId } });
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    await prisma.class.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
