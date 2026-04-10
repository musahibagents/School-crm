import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createAcademicYearSchema = z.object({
  name: z.string().min(1).max(20), // "2025-26"
  startDate: z.string().refine((d) => !isNaN(Date.parse(d)), "Invalid date"),
  endDate: z.string().refine((d) => !isNaN(Date.parse(d)), "Invalid date"),
  isCurrent: z.boolean().optional().default(false),
});

export async function GET() {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  try {
    const academicYears = await prisma.academicYear.findMany({
      where: { tenantId },
      orderBy: { startDate: "desc" },
      include: {
        _count: { select: { classes: true, exams: true } },
      },
    });

    return NextResponse.json({ academicYears });
  } catch (error) {
    console.error("GET /api/v1/settings/academic error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  const userRole = headers().get("x-user-role");

  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  if (userRole !== "TENANT_ADMIN" && userRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createAcademicYearSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, startDate, endDate, isCurrent } = parsed.data;

    // Validate date range
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end <= start) {
      return NextResponse.json(
        { error: "End date must be after start date" },
        { status: 400 }
      );
    }

    // Check for duplicate name
    const existing = await prisma.academicYear.findFirst({
      where: { tenantId, name: name.trim() },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Academic year with this name already exists" },
        { status: 409 }
      );
    }

    // If marking as current, unset any existing current year
    if (isCurrent) {
      await prisma.academicYear.updateMany({
        where: { tenantId, isCurrent: true },
        data: { isCurrent: false },
      });
    }

    const academicYear = await prisma.academicYear.create({
      data: {
        tenantId,
        name: name.trim(),
        startDate: start,
        endDate: end,
        isCurrent: isCurrent ?? false,
      },
      include: {
        _count: { select: { classes: true, exams: true } },
      },
    });

    return NextResponse.json({ academicYear }, { status: 201 });
  } catch (error) {
    console.error("POST /api/v1/settings/academic error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  const userRole = headers().get("x-user-role");

  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  if (userRole !== "TENANT_ADMIN" && userRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { id, isCurrent } = body as { id?: string; isCurrent?: boolean };

    if (!id) {
      return NextResponse.json({ error: "Academic year ID required" }, { status: 400 });
    }

    const year = await prisma.academicYear.findFirst({
      where: { id, tenantId },
    });
    if (!year) {
      return NextResponse.json({ error: "Academic year not found" }, { status: 404 });
    }

    // If setting as current, unset others first
    if (isCurrent) {
      await prisma.academicYear.updateMany({
        where: { tenantId, isCurrent: true },
        data: { isCurrent: false },
      });
    }

    const updated = await prisma.academicYear.update({
      where: { id },
      data: { isCurrent: isCurrent ?? year.isCurrent },
      include: {
        _count: { select: { classes: true, exams: true } },
      },
    });

    return NextResponse.json({ academicYear: updated });
  } catch (error) {
    console.error("PATCH /api/v1/settings/academic error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
