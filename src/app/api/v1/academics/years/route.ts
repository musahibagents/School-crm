import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";

export async function GET() {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);
    const years = await prisma.academicYear.findMany({
      where: { tenantId },
      orderBy: { startDate: "desc" },
      include: {
        _count: { select: { classes: true } },
      },
    });
    return NextResponse.json({ years });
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
      startDate?: string;
      endDate?: string;
      isCurrent?: boolean;
      copyStructureFromYearId?: string;
    };

    if (!body.name?.trim() || !body.startDate || !body.endDate) {
      return NextResponse.json({ error: "Name, startDate, and endDate are required" }, { status: 400 });
    }

    const existing = await prisma.academicYear.findUnique({
      where: { tenantId_name: { tenantId, name: body.name.trim() } },
    });
    if (existing) {
      return NextResponse.json({ error: "Academic year name already exists" }, { status: 409 });
    }

    // If setting as current, unset any existing current year
    if (body.isCurrent) {
      await prisma.academicYear.updateMany({
        where: { tenantId, isCurrent: true },
        data: { isCurrent: false },
      });
    }

    const year = await prisma.academicYear.create({
      data: {
        tenantId,
        name: body.name.trim(),
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        isCurrent: body.isCurrent ?? false,
      },
    });

    // Copy class/section structure from another year if requested
    if (body.copyStructureFromYearId) {
      const sourceClasses = await prisma.class.findMany({
        where: { academicYearId: body.copyStructureFromYearId, tenantId },
        include: { sections: true },
      });

      for (const cls of sourceClasses) {
        const newClass = await prisma.class.create({
          data: {
            tenantId,
            branchId: cls.branchId,
            academicYearId: year.id,
            name: cls.name,
            numericGrade: cls.numericGrade,
            boardType: cls.boardType,
          },
        });

        for (const section of cls.sections) {
          await prisma.section.create({
            data: {
              classId: newClass.id,
              name: section.name,
              maxStrength: section.maxStrength,
            },
          });
        }
      }
    }

    return NextResponse.json(year, { status: 201 });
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
    if (!id) return NextResponse.json({ error: "Year ID required (?id=)" }, { status: 400 });

    const body = (await req.json()) as {
      name?: string;
      startDate?: string;
      endDate?: string;
      isCurrent?: boolean;
    };

    // Verify year belongs to this tenant
    const existingYear = await prisma.academicYear.findFirst({ where: { id, tenantId } });
    if (!existingYear) return NextResponse.json({ error: "Academic year not found" }, { status: 404 });

    // If setting as current, unset all others first
    if (body.isCurrent) {
      await prisma.academicYear.updateMany({
        where: { tenantId, isCurrent: true, NOT: { id } },
        data: { isCurrent: false },
      });
    }

    const year = await prisma.academicYear.update({
      where: { id },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.startDate ? { startDate: new Date(body.startDate) } : {}),
        ...(body.endDate ? { endDate: new Date(body.endDate) } : {}),
        ...(body.isCurrent !== undefined ? { isCurrent: body.isCurrent } : {}),
      },
    });

    return NextResponse.json(year);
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
    if (!id) return NextResponse.json({ error: "Year ID required (?id=)" }, { status: 400 });

    // Verify year belongs to this tenant
    const yearToDelete = await prisma.academicYear.findFirst({ where: { id, tenantId } });
    if (!yearToDelete) return NextResponse.json({ error: "Academic year not found" }, { status: 404 });

    await prisma.academicYear.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
