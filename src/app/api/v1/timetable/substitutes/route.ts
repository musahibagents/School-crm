import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";
import type { DayOfWeek } from "@prisma/client";

const substituteQuerySchema = z.object({
  staffProfileId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tenantId: z.string(),
});

// GET /api/v1/timetable/substitutes?date=YYYY-MM-DD&periodNumber=3&tenantId=xxx
// Returns available substitute teachers for a given date + period
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "timetable:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId;
  const date = searchParams.get("date");
  const periodNumber = searchParams.get("periodNumber");

  if (!tenantId || !date) {
    return NextResponse.json({ error: "tenantId and date are required" }, { status: 400 });
  }

  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  const dateObj = new Date(date);
  const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const dayName = dayNames[dateObj.getDay()];

  if (!dayName || dayName === "SUNDAY") {
    return NextResponse.json({ error: "No classes on Sunday" }, { status: 400 });
  }

  const dayOfWeek = dayName as DayOfWeek;

  // Find teachers busy on that day+period
  const busyWhere: Record<string, unknown> = {
    tenantId,
    dayOfWeek: dayOfWeek as DayOfWeek,
  };
  if (periodNumber) {
    busyWhere.periodNumber = parseInt(periodNumber, 10);
  }

  const busySlots = await prisma.timetableSlot.findMany({
    where: busyWhere,
    select: { staffProfileId: true, periodNumber: true },
  });

  // Find teachers on leave that day
  const onLeave = await prisma.leaveApplication.findMany({
    where: {
      tenantId,
      status: "APPROVED",
      fromDate: { lte: dateObj },
      toDate: { gte: dateObj },
    },
    select: {
      applicant: {
        select: { staffProfile: { select: { id: true } } },
      },
    },
  });

  const onLeaveStaffIds = new Set(
    onLeave
      .map((l) => l.applicant.staffProfile?.id)
      .filter(Boolean) as string[]
  );

  // Build busy map: staffId -> Set of period numbers
  const busyMap = new Map<string, Set<number>>();
  for (const slot of busySlots) {
    if (!slot.staffProfileId) continue;
    if (!busyMap.has(slot.staffProfileId)) busyMap.set(slot.staffProfileId, new Set());
    busyMap.get(slot.staffProfileId)!.add(slot.periodNumber);
  }

  // Get all active staff for this tenant
  const allStaff = await prisma.staffProfile.findMany({
    where: {
      user: { tenantId, isActive: true },
    },
    include: {
      user: { select: { name: true, role: true } },
      subjectAssignments: {
        include: { subject: { select: { name: true } } },
      },
    },
  });

  // Filter to available teachers
  const targetPeriod = periodNumber ? parseInt(periodNumber, 10) : null;

  const available = allStaff
    .filter((staff) => {
      if (onLeaveStaffIds.has(staff.id)) return false;
      if (targetPeriod) {
        const busyPeriods = busyMap.get(staff.id);
        if (busyPeriods?.has(targetPeriod)) return false;
      }
      return true;
    })
    .map((staff) => ({
      staffProfileId: staff.id,
      name: staff.user.name,
      role: staff.user.role,
      subjects: staff.subjectAssignments.map((sa) => sa.subject.name),
      busyPeriods: Array.from(busyMap.get(staff.id) ?? []),
    }));

  return NextResponse.json({ available, date, dayOfWeek });
}

// POST /api/v1/timetable/substitutes
// Triggered when a leave is approved for a PROFESSOR — finds available subs per period
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "leave:approve")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = substituteQuerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { staffProfileId, date, tenantId } = parsed.data;

  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  const dateObj = new Date(date);
  const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const dayName = dayNames[dateObj.getDay()];

  if (!dayName || dayName === "SUNDAY") {
    return NextResponse.json({ availableByPeriod: {} });
  }

  const dayOfWeek = dayName as DayOfWeek;

  // Get all timetable slots for the absent teacher on this day
  const absentSlots = await prisma.timetableSlot.findMany({
    where: {
      tenantId,
      staffProfileId,
      dayOfWeek,
      isAdditionalClass: false,
    },
    include: {
      subject: { select: { id: true, name: true } },
      class: { select: { id: true, name: true } },
      section: { select: { id: true, name: true } },
    },
    orderBy: { periodNumber: "asc" },
  });

  if (absentSlots.length === 0) {
    return NextResponse.json({ availableByPeriod: {}, absentSlots: [] });
  }

  // Get all busy slots for this day
  const allBusySlots = await prisma.timetableSlot.findMany({
    where: {
      tenantId,
      dayOfWeek,
      staffProfileId: { not: staffProfileId },
    },
    select: { staffProfileId: true, periodNumber: true },
  });

  // Get teachers on leave
  const onLeave = await prisma.leaveApplication.findMany({
    where: {
      tenantId,
      status: "APPROVED",
      fromDate: { lte: dateObj },
      toDate: { gte: dateObj },
    },
    select: {
      applicant: {
        select: { staffProfile: { select: { id: true } } },
      },
    },
  });

  const onLeaveIds = new Set(
    onLeave.map((l) => l.applicant.staffProfile?.id).filter(Boolean) as string[]
  );

  // Build busy map
  const busyMap = new Map<string, Set<number>>();
  for (const slot of allBusySlots) {
    if (!slot.staffProfileId) continue;
    if (!busyMap.has(slot.staffProfileId)) busyMap.set(slot.staffProfileId, new Set());
    busyMap.get(slot.staffProfileId)!.add(slot.periodNumber);
  }

  // All eligible staff
  const allStaff = await prisma.staffProfile.findMany({
    where: {
      id: { not: staffProfileId },
      user: { tenantId, isActive: true },
    },
    include: {
      user: { select: { name: true } },
      subjectAssignments: {
        include: { subject: { select: { id: true, name: true } } },
      },
    },
  });

  // Build available teachers per period
  const availableByPeriod: Record<number, Array<{
    staffProfileId: string;
    name: string;
    subjects: string[];
    teachesSubject: boolean;
  }>> = {};

  for (const slot of absentSlots) {
    const period = slot.periodNumber;
    availableByPeriod[period] = allStaff
      .filter((staff) => {
        if (onLeaveIds.has(staff.id)) return false;
        const busy = busyMap.get(staff.id);
        if (busy?.has(period)) return false;
        return true;
      })
      .map((staff) => ({
        staffProfileId: staff.id,
        name: staff.user.name,
        subjects: staff.subjectAssignments.map((sa) => sa.subject.name),
        teachesSubject: staff.subjectAssignments.some((sa) => sa.subject.id === slot.subjectId),
      }))
      .sort((a, b) => {
        // Prioritize teachers who teach the same subject
        if (a.teachesSubject && !b.teachesSubject) return -1;
        if (!a.teachesSubject && b.teachesSubject) return 1;
        return a.name.localeCompare(b.name);
      });
  }

  const serializedSlots = absentSlots.map((s) => ({
    id: s.id,
    periodNumber: s.periodNumber,
    startTime: s.startTime,
    endTime: s.endTime,
    subject: s.subject,
    class: s.class,
    section: s.section,
  }));

  return NextResponse.json({ availableByPeriod, absentSlots: serializedSlots });
}
