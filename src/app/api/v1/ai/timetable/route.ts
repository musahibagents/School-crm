import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";
import { generateTimetable, type TimetableConstraints } from "@/lib/ai/timetable";
import type { DayOfWeek } from "@prisma/client";

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    const session = await requireSession();
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      branchId: string;
      academicYearId: string;
      classIds: string[];
      workingDays?: string[];
      periodsPerDay?: number;
      periodDurationMins?: number;
      schoolStartTime?: string;
      preferences?: {
        mathScienceInMorning?: boolean;
        sportsInLastPeriod?: boolean;
        noTeacherBackToBack?: boolean;
      };
    };

    if (!body.branchId || !body.academicYearId || !body.classIds?.length) {
      return NextResponse.json({ error: "branchId, academicYearId, and classIds are required" }, { status: 400 });
    }

    // Load tenant info
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true },
    });

    const branch = await prisma.branch.findUnique({
      where: { id: body.branchId },
      select: { name: true },
    });

    // Load classes with sections
    const classes = await prisma.class.findMany({
      where: { id: { in: body.classIds }, tenantId },
      include: {
        sections: { select: { id: true, name: true } },
        subjects: {
          include: {
            subjectAssignments: {
              where: { academicYearId: body.academicYearId },
              include: {
                staffProfile: {
                  include: { user: { select: { name: true } } },
                },
              },
            },
          },
        },
      },
    });

    // Build AI constraint object
    const constraintClasses: TimetableConstraints["classes"] = [];

    for (const cls of classes) {
      const sections = cls.sections.length > 0 ? cls.sections : [{ id: cls.id, name: "A" }];
      for (const section of sections) {
        const subjects = cls.subjects
          .filter((s) => s.subjectAssignments.length > 0)
          .map((s) => {
            const assignment = s.subjectAssignments[0]!;
            return {
              subjectId: s.id,
              subjectName: s.name,
              periodsPerWeek: 4,
              teacherId: assignment.staffProfile.id,
              teacherName: assignment.staffProfile.user.name,
              requiresLab: false,
              labPeriods: 2,
            };
          });

        if (subjects.length > 0) {
          constraintClasses.push({
            classId: cls.id,
            className: cls.name,
            sectionName: section.name,
            subjects,
          });
        }
      }
    }

    if (constraintClasses.length === 0) {
      return NextResponse.json({ error: "No classes with subject assignments found" }, { status: 400 });
    }

    const constraints: TimetableConstraints = {
      schoolName: tenant?.name ?? "School",
      branchName: branch?.name ?? "Main",
      workingDays: body.workingDays ?? ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
      periodsPerDay: body.periodsPerDay ?? 8,
      periodDurationMins: body.periodDurationMins ?? 45,
      schoolStartTime: body.schoolStartTime ?? "08:00",
      classes: constraintClasses,
      preferences: body.preferences,
    };

    // Generate timetable via AI
    const result = await generateTimetable(constraints);

    // Optionally save the generated slots
    if (result.slots.length > 0) {
      // Clear existing slots for these classes/branch/year
      await prisma.timetableSlot.deleteMany({
        where: {
          tenantId,
          branchId: body.branchId,
          academicYearId: body.academicYearId,
          classId: { in: body.classIds },
        },
      });

      // Map teacher IDs from AI result back to actual staff profile IDs
      const staffProfiles = await prisma.staffProfile.findMany({
        where: { user: { tenantId } },
        select: { id: true },
      });
      const validStaffIds = new Set(staffProfiles.map((s) => s.id));

      const slotsToCreate = result.slots
        .filter((s) => validStaffIds.has(s.teacherId))
        .map((slot) => ({
          tenantId,
          branchId: body.branchId,
          academicYearId: body.academicYearId,
          classId: slot.classId,
          subjectId: slot.subjectId,
          staffProfileId: slot.teacherId,
          dayOfWeek: slot.dayOfWeek as DayOfWeek,
          periodNumber: slot.periodNumber,
          startTime: slot.startTime,
          endTime: slot.endTime,
          effectiveFrom: new Date(),
        }));

      if (slotsToCreate.length > 0) {
        await prisma.timetableSlot.createMany({ data: slotsToCreate });
      }
    }

    return NextResponse.json({
      slots: result.slots,
      conflicts: result.conflicts,
      warnings: result.warnings,
      saved: result.slots.length,
    });
  } catch (err) {
    console.error("[AI Timetable]", err);
    return NextResponse.json({ error: "Failed to generate timetable" }, { status: 500 });
  }
}
