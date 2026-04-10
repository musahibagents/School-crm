import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

const conflictSlotSchema = z.object({
  dayOfWeek: z.enum([
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ]),
  periodNumber: z.number().int().min(1).max(12),
  staffProfileId: z.string().nullable().optional(),
  classId: z.string(),
  sectionId: z.string().optional(),
});

const checkConflictsSchema = z.object({
  tenantId: z.string(),
  academicYearId: z.string().optional(),
  slots: z.array(conflictSlotSchema).min(1),
  excludeClassId: z.string().optional(),
});

// POST /api/v1/timetable/conflicts — check for conflicts before saving
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "timetable:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = checkConflictsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { tenantId, academicYearId, slots, excludeClassId } = parsed.data;

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  const conflicts: string[] = [];

  // Only check slots that have a staffProfileId
  const staffSlots = slots.filter((s) => s.staffProfileId);
  if (staffSlots.length === 0) {
    return NextResponse.json({ conflicts: [] });
  }

  const staffIds = Array.from(new Set(staffSlots.map((s) => s.staffProfileId!)));

  // Fetch all existing slots for these staff members
  const where: Record<string, unknown> = {
    tenantId,
    staffProfileId: { in: staffIds },
  };
  if (academicYearId) where.academicYearId = academicYearId;
  if (excludeClassId) where.NOT = { classId: excludeClassId };

  const existingSlots = await prisma.timetableSlot.findMany({
    where,
    include: {
      class: { select: { name: true } },
      section: { select: { name: true } },
    },
  });

  // Also fetch staff user names for readable conflict messages
  const staffProfiles = await prisma.staffProfile.findMany({
    where: { id: { in: staffIds } },
    include: { user: { select: { name: true } } },
  });
  const staffNameMap = new Map(
    staffProfiles.map((sp) => [sp.id, sp.user.name ?? sp.id])
  );

  // Check each submitted slot against existing slots
  for (const slot of staffSlots) {
    for (const existing of existingSlots) {
      if (
        slot.staffProfileId === existing.staffProfileId &&
        slot.dayOfWeek === existing.dayOfWeek &&
        slot.periodNumber === existing.periodNumber
      ) {
        const teacherName = staffNameMap.get(slot.staffProfileId!) ?? slot.staffProfileId;
        const sectionLabel = existing.section?.name
          ? `-${existing.section.name}`
          : "";
        conflicts.push(
          `${teacherName} is already teaching ${existing.class.name}${sectionLabel} Period ${existing.periodNumber} on ${existing.dayOfWeek}`
        );
      }
    }
  }

  return NextResponse.json({ conflicts });
}
