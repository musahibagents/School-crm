import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const slotSchema = z.object({
  dayOfWeek: z.enum([
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ]),
  periodNumber: z.number().int().min(1).max(12),
  subjectId: z.string(),
  staffProfileId: z.string().nullable().optional(),
  startTime: z.string().regex(timeRegex, "Must be HH:MM format"),
  endTime: z.string().regex(timeRegex, "Must be HH:MM format"),
  room: z.string().optional(),
});

const bulkUpsertSchema = z.object({
  tenantId: z.string(),
  branchId: z.string(),
  classId: z.string(),
  sectionId: z.string().optional(),
  academicYearId: z.string(),
  effectiveFrom: z.string(),
  slots: z.array(slotSchema).min(1),
});

// GET /api/v1/timetable — list timetable slots with filters
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "timetable:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId ?? "";
  const classId = searchParams.get("classId");
  const sectionId = searchParams.get("sectionId");
  const staffProfileId = searchParams.get("staffProfileId");
  const dayOfWeek = searchParams.get("dayOfWeek");
  const academicYearId = searchParams.get("academicYearId");

  if (!tenantId) {
    return NextResponse.json(
      { error: "Missing required param: tenantId" },
      { status: 400 }
    );
  }

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  const where: Record<string, unknown> = { tenantId };
  if (classId) where.classId = classId;
  if (sectionId) where.sectionId = sectionId;
  if (staffProfileId) where.staffProfileId = staffProfileId;
  if (dayOfWeek) where.dayOfWeek = dayOfWeek;
  if (academicYearId) where.academicYearId = academicYearId;

  const slots = await prisma.timetableSlot.findMany({
    where,
    include: {
      subject: { select: { id: true, name: true, code: true } },
      class: { select: { id: true, name: true } },
      section: { select: { id: true, name: true } },
    },
    orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
  });

  return NextResponse.json({ slots });
}

// POST /api/v1/timetable — bulk upsert timetable for a class+section
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "timetable:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = bulkUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { tenantId, branchId, classId, sectionId, academicYearId, effectiveFrom, slots } =
    parsed.data;

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Validate: no teacher double-booking
  // Check within the submitted slots themselves
  const staffSlotKeys = new Map<string, string>();
  for (const slot of slots) {
    if (!slot.staffProfileId) continue;
    const key = `${slot.staffProfileId}-${slot.dayOfWeek}-${slot.periodNumber}`;
    if (staffSlotKeys.has(key)) {
      return NextResponse.json(
        {
          error: `Double-booking in submitted slots: same teacher assigned to ${slot.dayOfWeek} Period ${slot.periodNumber} more than once`,
        },
        { status: 400 }
      );
    }
    staffSlotKeys.set(key, `${classId}-${sectionId ?? "none"}`);
  }

  // Check against existing slots in other classes
  const staffIds = Array.from(
    new Set(slots.filter((s) => s.staffProfileId).map((s) => s.staffProfileId!))
  );

  if (staffIds.length > 0) {
    const existingConflicts = await prisma.timetableSlot.findMany({
      where: {
        tenantId,
        academicYearId,
        staffProfileId: { in: staffIds },
        // Exclude the class+section we are replacing
        NOT: {
          classId,
          ...(sectionId ? { sectionId } : {}),
        },
      },
      select: {
        staffProfileId: true,
        dayOfWeek: true,
        periodNumber: true,
        classId: true,
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    for (const existing of existingConflicts) {
      for (const slot of slots) {
        if (
          slot.staffProfileId === existing.staffProfileId &&
          slot.dayOfWeek === existing.dayOfWeek &&
          slot.periodNumber === existing.periodNumber
        ) {
          const sectionLabel = existing.section?.name
            ? `-${existing.section.name}`
            : "";
          return NextResponse.json(
            {
              error: `Teacher double-booking: staff ${existing.staffProfileId} is already teaching ${existing.class.name}${sectionLabel} on ${existing.dayOfWeek} Period ${existing.periodNumber}`,
            },
            { status: 409 }
          );
        }
      }
    }
  }

  // Transaction: delete existing slots for class+section+academicYear, then createMany
  const effectiveFromDate = new Date(effectiveFrom);

  const result = await prisma.$transaction(async (tx) => {
    await tx.timetableSlot.deleteMany({
      where: {
        tenantId,
        classId,
        ...(sectionId ? { sectionId } : { sectionId: null }),
        academicYearId,
      },
    });

    const data = slots.map((slot) => ({
      tenantId,
      branchId,
      classId,
      sectionId: sectionId ?? null,
      subjectId: slot.subjectId,
      staffProfileId: slot.staffProfileId ?? null,
      dayOfWeek: slot.dayOfWeek,
      periodNumber: slot.periodNumber,
      startTime: slot.startTime,
      endTime: slot.endTime,
      room: slot.room ?? null,
      academicYearId,
      effectiveFrom: effectiveFromDate,
      isAdditionalClass: false,
    }));

    const created = await tx.timetableSlot.createMany({ data });
    return created;
  });

  return NextResponse.json({
    success: true,
    created: result.count,
  });
}
