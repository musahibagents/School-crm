import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteParams {
  params: { studentId: string };
}

// GET /api/v1/students/[studentId]/marks
// Auth: PARENT (with GuardianStudent link check), TENANT_ADMIN, PROFESSOR
// Query: academicYearId?, examId?
export async function GET(req: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, tenantId, id: userId } = session.user;
  const { studentId } = params;

  if (!["PARENT", "TENANT_ADMIN", "PROFESSOR", "SUPER_ADMIN"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // CRITICAL: For PARENT — verify GuardianStudent link before returning any data
  if (role === "PARENT") {
    const link = await prisma.guardianStudent.findFirst({
      where: {
        guardian: { userId: userId! },
        studentId,
      },
    });
    if (!link) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Verify student belongs to same tenant (skip for SUPER_ADMIN)
  if (role !== "SUPER_ADMIN") {
    const student = await prisma.student.findFirst({
      where: { id: studentId, tenantId: tenantId! },
      select: { id: true },
    });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
  }

  const url = new URL(req.url);
  const academicYearId = url.searchParams.get("academicYearId") ?? undefined;
  const examId = url.searchParams.get("examId") ?? undefined;

  // Build exam filter
  const examWhere: Record<string, unknown> = { tenantId: tenantId! };
  if (academicYearId) examWhere.academicYearId = academicYearId;
  if (examId) examWhere.id = examId;

  const marks = await prisma.mark.findMany({
    where: {
      studentId,
      tenantId: tenantId!,
      exam: examWhere,
    },
    include: {
      exam: {
        select: {
          id: true,
          name: true,
          examType: true,
          startDate: true,
          endDate: true,
          isPublished: true,
          academicYear: { select: { id: true, name: true } },
        },
      },
      subject: {
        select: {
          id: true,
          name: true,
          code: true,
          maxMarks: true,
          passingMarks: true,
        },
      },
    },
    orderBy: [{ exam: { startDate: "asc" } }, { subject: { name: "asc" } }],
  });

  // Only return published exam marks to parents
  const filtered =
    role === "PARENT" ? marks.filter((m) => m.exam.isPublished) : marks;

  // Fetch all exams for the student's class to return available exams list
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      name: true,
      admissionNumber: true,
      class: { select: { id: true, name: true, academicYearId: true } },
      section: { select: { id: true, name: true } },
    },
  });

  // Current academic year if not provided
  let currentAcademicYear = null;
  if (!academicYearId && student?.class?.academicYearId) {
    currentAcademicYear = await prisma.academicYear.findUnique({
      where: { id: student.class.academicYearId },
      select: { id: true, name: true, isCurrent: true },
    });
  }

  // Attendance summary for the current academic year
  const attendanceSummary = await prisma.attendance.aggregate({
    where: {
      studentId,
      tenantId: tenantId!,
    },
    _count: { id: true },
  });
  const presentCount = await prisma.attendance.count({
    where: {
      studentId,
      tenantId: tenantId!,
      status: "PRESENT",
    },
  });
  const lateCount = await prisma.attendance.count({
    where: {
      studentId,
      tenantId: tenantId!,
      status: "LATE",
    },
  });

  const totalDays = attendanceSummary._count.id;
  const attendancePct =
    totalDays > 0
      ? Math.round(((presentCount + lateCount * 0.5) / totalDays) * 100)
      : null;

  return NextResponse.json({
    student,
    currentAcademicYear,
    marks: filtered,
    attendancePct,
    totalPresent: presentCount,
    totalDays,
  });
}
