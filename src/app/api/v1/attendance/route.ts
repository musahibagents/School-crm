import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { sendAttendanceAbsentSMS } from "@/lib/sms";
import { z } from "zod";

const attendanceEntrySchema = z.object({
  studentId: z.string(),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY"]),
  remarks: z.string().optional(),
});

const submitAttendanceSchema = z.object({
  tenantId: z.string(),
  classId: z.string(),
  sectionId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodNumber: z.number().int().min(1).max(8).optional().nullable(),
  subjectId: z.string().optional().nullable(),
  attendances: z.array(attendanceEntrySchema).min(1),
});

// POST /api/v1/attendance — submit attendance for a class
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "attendance:mark")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = submitAttendanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { tenantId, classId, sectionId, date, attendances, periodNumber, subjectId } = parsed.data;

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Verify professor is assigned to teach this class (via SubjectAssignment)
  const userId = session.user.id ?? session.user.uniqueId;
  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true },
  });

  if (!staffProfile && session.user.role === "PROFESSOR") {
    return NextResponse.json({ error: "Staff profile not found" }, { status: 404 });
  }

  if (session.user.role === "PROFESSOR" && staffProfile) {
    // Professor must have at least one SubjectAssignment in this class
    const assignment = await prisma.subjectAssignment.findFirst({
      where: {
        staffProfileId: staffProfile.id,
        subject: { classId },
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: "Forbidden: not assigned to teach this class" },
        { status: 403 }
      );
    }
  }

  // Check if attendance already submitted for this date+class+period
  const attendanceDate = new Date(date);
  const studentIds = attendances.map((a) => a.studentId);

  const existing = await prisma.attendance.findFirst({
    where: {
      tenantId,
      studentId: { in: studentIds },
      date: attendanceDate,
      periodNumber: periodNumber ?? null,
    },
  });

  if (existing) {
    return NextResponse.json(
      { error: `Attendance already submitted for this date${periodNumber ? ` (Period ${periodNumber})` : ""}. Use PATCH to update.` },
      { status: 409 }
    );
  }

  const markedById = userId;

  // Create all attendance records
  const attendanceData = attendances.map((a) => ({
    tenantId,
    studentId: a.studentId,
    date: attendanceDate,
    status: a.status as "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY",
    markedById,
    remarks: a.remarks,
    smsNotified: false,
    ...(periodNumber ? { periodNumber } : {}),
    ...(subjectId ? { subjectId } : {}),
  }));

  await prisma.attendance.createMany({
    data: attendanceData,
    skipDuplicates: true,
  });

  // Send SMS for ABSENT students — fire-and-forget (only for daily attendance, not per-period)
  const absentStudentIds = attendances
    .filter((a) => a.status === "ABSENT")
    .map((a) => a.studentId);

  if (absentStudentIds.length > 0 && !periodNumber) {
    // Fire-and-forget: don't await, let SMS send in background
    (async () => {
      const absentStudents = await prisma.student.findMany({
        where: { id: { in: absentStudentIds }, tenantId },
        select: {
          id: true,
          name: true,
          guardianStudents: {
            where: { receivesNotifications: true },
            include: {
              guardian: {
                include: {
                  user: { select: { phone: true } },
                },
              },
            },
          },
        },
      });

      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { phone: true, name: true },
      });

      const formattedDate = new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

      for (const student of absentStudents) {
        for (const gs of student.guardianStudents) {
          const phone = gs.guardian.user.phone;
          if (!phone) continue;

          sendAttendanceAbsentSMS({
            parentPhone: phone,
            studentName: student.name,
            date: formattedDate,
            schoolPhone: tenant?.phone ?? "school",
          })
            .then(async (result) => {
              if (result.success) {
                await prisma.attendance.updateMany({
                  where: { studentId: student.id, date: attendanceDate, tenantId, periodNumber: null },
                  data: { smsNotified: true, smsNotifiedAt: new Date() },
                });
              }
            })
            .catch((err) => console.error("[Attendance SMS] Failed for student", student.id, err));
        }
      }
    })().catch((err) => console.error("[Attendance SMS] Background task failed:", err));
  }

  return NextResponse.json({
    success: true,
    created: attendances.length,
  });
}

// GET /api/v1/attendance?classId=&sectionId=&date=&tenantId=
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "attendance:read_class")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId ?? "";
  const classId = searchParams.get("classId");
  const sectionId = searchParams.get("sectionId");
  const date = searchParams.get("date");
  const periodNumberParam = searchParams.get("periodNumber");
  const periodNumber = periodNumberParam ? parseInt(periodNumberParam, 10) : null;

  // ?listClasses=true — return classes the professor teaches (with sections)
  if (searchParams.get("listClasses") === "true") {
    if (!tenantId) return NextResponse.json({ classes: [] });

    if (session.user.role === "TENANT_ADMIN" || session.user.role === "SUPER_ADMIN") {
      const classes = await prisma.class.findMany({
        where: { tenantId },
        include: { sections: { orderBy: { name: "asc" } } },
        orderBy: { numericGrade: "asc" },
      });
      return NextResponse.json({ classes });
    }

    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId: session.user.id ?? session.user.uniqueId, user: { tenantId } },
    });
    if (!staffProfile) return NextResponse.json({ classes: [] });

    const assignments = await prisma.subjectAssignment.findMany({
      where: { staffProfileId: staffProfile.id },
      include: {
        subject: {
          include: { class: { include: { sections: { orderBy: { name: "asc" } } } } },
        },
      },
    });

    const classMap = new Map<string, { id: string; name: string; sections: { id: string; name: string }[] }>();
    for (const a of assignments) {
      const cls = a.subject.class;
      if (!classMap.has(cls.id)) {
        classMap.set(cls.id, { id: cls.id, name: cls.name, sections: cls.sections });
      }
    }
    return NextResponse.json({ classes: Array.from(classMap.values()) });
  }

  if (!tenantId || !classId || !date) {
    return NextResponse.json(
      { error: "Missing required params: tenantId, classId, date" },
      { status: 400 }
    );
  }

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  const attendanceDate = new Date(date);

  // Fetch students in class/section
  const students = await prisma.student.findMany({
    where: {
      tenantId,
      classId,
      ...(sectionId ? { sectionId } : {}),
      isActive: true,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      admissionNumber: true,
      uniqueId: true,
      rollNumber: true,
      photoUrl: true,
    },
    orderBy: { name: "asc" },
  });

  // Fetch existing attendance for these students on this date (optionally filtered by period)
  const existingAttendance = await prisma.attendance.findMany({
    where: {
      tenantId,
      studentId: { in: students.map((s) => s.id) },
      date: attendanceDate,
      ...(periodNumber !== null ? { periodNumber } : { periodNumber: null }),
    },
    include: {
      subject: { select: { id: true, name: true } },
    },
  });

  const attendanceMap = new Map(existingAttendance.map((a) => [a.studentId, a]));

  const result = students.map((s) => ({
    ...s,
    attendance: attendanceMap.get(s.id) ?? null,
  }));

  const isFinalized = existingAttendance.length === students.length && students.length > 0;

  return NextResponse.json({
    students: result,
    isFinalized,
    date,
    classId,
    sectionId,
    periodNumber,
  });
}
