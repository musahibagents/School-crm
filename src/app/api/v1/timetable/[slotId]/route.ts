import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const patchSchema = z.object({
  subjectId: z.string().optional(),
  staffProfileId: z.string().nullable().optional(),
  room: z.string().nullable().optional(),
  startTime: z.string().regex(timeRegex, "Must be HH:MM format").optional(),
  endTime: z.string().regex(timeRegex, "Must be HH:MM format").optional(),
});

// PATCH /api/v1/timetable/[slotId] — update a single slot
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slotId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "timetable:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { slotId } = await params;

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updates = parsed.data;

  // Fetch existing slot
  const existingSlot = await prisma.timetableSlot.findUnique({
    where: { id: slotId },
  });

  if (!existingSlot) {
    return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  }

  // Verify tenant access
  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.tenantId !== existingSlot.tenantId
  ) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // If staffProfileId is changing, check for double-booking
  if (
    updates.staffProfileId !== undefined &&
    updates.staffProfileId !== null &&
    updates.staffProfileId !== existingSlot.staffProfileId
  ) {
    const conflict = await prisma.timetableSlot.findFirst({
      where: {
        tenantId: existingSlot.tenantId,
        academicYearId: existingSlot.academicYearId,
        staffProfileId: updates.staffProfileId,
        dayOfWeek: existingSlot.dayOfWeek,
        periodNumber: existingSlot.periodNumber,
        id: { not: slotId },
      },
      include: {
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    if (conflict) {
      const sectionLabel = conflict.section?.name
        ? `-${conflict.section.name}`
        : "";
      return NextResponse.json(
        {
          error: `Teacher double-booking: staff is already teaching ${conflict.class.name}${sectionLabel} on ${conflict.dayOfWeek} Period ${conflict.periodNumber}`,
        },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.timetableSlot.update({
    where: { id: slotId },
    data: updates,
  });

  return NextResponse.json({ success: true, slot: updated });
}

// DELETE /api/v1/timetable/[slotId] — delete a single slot
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ slotId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "timetable:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { slotId } = await params;

  const existingSlot = await prisma.timetableSlot.findUnique({
    where: { id: slotId },
  });

  if (!existingSlot) {
    return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  }

  // Verify tenant access
  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.tenantId !== existingSlot.tenantId
  ) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  await prisma.timetableSlot.delete({ where: { id: slotId } });

  return NextResponse.json({ success: true });
}
