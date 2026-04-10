import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { findSubstituteTeachers } from "@/lib/ai/timetable";
import { sendSubstituteClassSMS, sendLeaveStatusSMS } from "@/lib/sms";
import { z } from "zod";

const approveRejectSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  adminRemarks: z.string().optional(),
  approvalRemarks: z.string().optional(), // alias accepted from AdminLeavesClient
});

// PATCH /api/v1/leaves/[id] — approve or reject (TENANT_ADMIN only)
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "leave:approve")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = approveRejectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { status } = parsed.data;
  const adminRemarks = parsed.data.adminRemarks ?? parsed.data.approvalRemarks;

  // Fetch the leave application
  const leave = await prisma.leaveApplication.findUnique({
    where: { id: params.id },
    include: {
      applicant: {
        select: {
          name: true,
          phone: true,
          tenantId: true,
          role: true,
          staffProfile: { select: { id: true } },
        },
      },
    },
  });

  if (!leave) {
    return NextResponse.json({ error: "Leave application not found" }, { status: 404 });
  }

  // Verify tenant access
  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.tenantId !== leave.tenantId
  ) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  if (leave.status !== "PENDING") {
    return NextResponse.json(
      { error: `Leave is already ${leave.status}` },
      { status: 409 }
    );
  }

  // Update the leave status
  const updatedLeave = await prisma.leaveApplication.update({
    where: { id: params.id },
    data: {
      status,
      approvedById: session.user.id!,
      approvalRemarks: adminRemarks ?? null,
      actionAt: new Date(),
    },
  });

  // On approval: handle substitute teacher assignment
  if (status === "APPROVED" && leave.applicant.role === "PROFESSOR") {
    const staffProfileId = leave.applicant.staffProfile?.id;

    if (staffProfileId) {
      // Fire-and-forget substitute assignment
      handleSubstituteAssignment({
        tenantId: leave.tenantId,
        staffProfileId,
        absentTeacherName: leave.applicant.name,
        fromDate: leave.fromDate,
        toDate: leave.toDate,
      }).catch((err) => {
        console.error("[Substitute Assignment] Failed:", err);
      });
    }
  }

  // Send leave status SMS to applicant — fire-and-forget
  if (leave.applicant.phone) {
    const fromDateStr = leave.fromDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const toDateStr = leave.toDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    sendLeaveStatusSMS({
      phone: leave.applicant.phone,
      name: leave.applicant.name,
      status,
      fromDate: fromDateStr,
      toDate: toDateStr,
    }).catch((err) => {
      console.error("[Leave Status SMS] Failed:", err);
    });
  }

  return NextResponse.json({ success: true, leave: updatedLeave });
}

async function handleSubstituteAssignment(params: {
  tenantId: string;
  staffProfileId: string;
  absentTeacherName: string;
  fromDate: Date;
  toDate: Date;
}) {
  const { tenantId, staffProfileId, absentTeacherName, fromDate, toDate } = params;

  // Get all timetable slots for the absent professor
  const absentSlots = await prisma.timetableSlot.findMany({
    where: {
      tenantId,
      staffProfileId,
    },
    include: {
      subject: true,
      class: true,
      section: true,
    },
  });

  if (absentSlots.length === 0) return;

  // Get current academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { tenantId, isCurrent: true },
    select: { id: true },
  });

  if (!academicYear) return;

  // Get all other staff who are NOT on leave for those dates
  const allOtherStaff = await prisma.staffProfile.findMany({
    where: {
      id: { not: staffProfileId },
      user: { tenantId, isActive: true },
    },
    include: {
      user: { select: { name: true, phone: true } },
      subjectAssignments: {
        include: { subject: true },
      },
    },
  });

  // Get their timetable slots to determine free periods
  const otherStaffSlots = await prisma.timetableSlot.findMany({
    where: {
      tenantId,
      staffProfileId: { in: allOtherStaff.map((s) => s.id) },
    },
    select: {
      staffProfileId: true,
      dayOfWeek: true,
      periodNumber: true,
    },
  });

  const busySlotMap = new Map<string, Set<string>>();
  for (const slot of otherStaffSlots) {
    if (!slot.staffProfileId) continue;
    const key = slot.staffProfileId;
    if (!busySlotMap.has(key)) busySlotMap.set(key, new Set());
    busySlotMap.get(key)!.add(`${slot.dayOfWeek}:${slot.periodNumber}`);
  }

  const availableTeachers = allOtherStaff.map((staff) => {
    const busyKeys = busySlotMap.get(staff.id) ?? new Set();
    const allPossibleSlots: Array<{ dayOfWeek: string; period: number }> = [];

    const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    for (const day of days) {
      for (let period = 1; period <= 8; period++) {
        if (!busyKeys.has(`${day}:${period}`)) {
          allPossibleSlots.push({ dayOfWeek: day, period });
        }
      }
    }

    return {
      teacherId: staff.id,
      teacherName: staff.user.name,
      subjects: staff.subjectAssignments.map((sa) => sa.subject.name),
      freeSlots: allPossibleSlots,
    };
  });

  const absentSlotsForAI = absentSlots.map((slot, i) => ({
    className: slot.class.name,
    subjectName: slot.subject.name,
    dayOfWeek: slot.dayOfWeek,
    period: slot.periodNumber,
    time: `${slot.startTime}–${slot.endTime}`,
  }));

  // Use AI to find best substitutes
  const suggestions = await findSubstituteTeachers({
    absentTeacherName,
    absentSlots: absentSlotsForAI,
    availableTeachers,
  });

  // Generate dates between fromDate and toDate
  const dates: Date[] = [];
  const cursor = new Date(fromDate);
  while (cursor <= toDate) {
    dates.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  // For each suggestion, create substitute TimetableSlot entries
  for (const suggestion of suggestions) {
    const originalSlot = absentSlots[suggestion.slotIndex];
    if (!originalSlot) continue;

    const substituteStaff = allOtherStaff.find((s) => s.id === suggestion.teacherId);
    if (!substituteStaff) continue;

    for (const date of dates) {
      // Only create for dates that match the dayOfWeek
      const dayNames = [
        "SUNDAY",
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "FRIDAY",
        "SATURDAY",
      ];
      const dateDayName = dayNames[date.getDay()];
      if (dateDayName !== originalSlot.dayOfWeek) continue;

      try {
        await prisma.timetableSlot.create({
          data: {
            tenantId,
            branchId: originalSlot.branchId,
            classId: originalSlot.classId,
            sectionId: originalSlot.sectionId,
            subjectId: originalSlot.subjectId,
            staffProfileId: suggestion.teacherId,
            dayOfWeek: originalSlot.dayOfWeek,
            periodNumber: originalSlot.periodNumber,
            startTime: originalSlot.startTime,
            endTime: originalSlot.endTime,
            room: originalSlot.room,
            isAdditionalClass: true,
            originalSlotId: originalSlot.id,
            academicYearId: academicYear.id,
            effectiveFrom: date,
            effectiveTo: date,
          },
        });

        // Send SMS to substitute teacher — fire-and-forget
        if (substituteStaff.user.phone) {
          sendSubstituteClassSMS({
            professorPhone: substituteStaff.user.phone,
            professorName: substituteStaff.user.name,
            className: originalSlot.class.name,
            subject: originalSlot.subject.name,
            time: `${originalSlot.startTime}–${originalSlot.endTime}`,
            date: date.toLocaleDateString("en-IN", {
              weekday: "long",
              day: "2-digit",
              month: "short",
            }),
          }).catch((err) => {
            console.error("[Substitute SMS] Failed:", err);
          });
        }
      } catch (err) {
        console.error("[Substitute TimetableSlot] Failed to create:", err);
      }
    }
  }
}
