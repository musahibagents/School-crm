import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteParams {
  params: { studentId: string };
}

// GET /api/v1/students/[studentId]/attendance
// Auth: PARENT (with GuardianStudent link check), TENANT_ADMIN, PROFESSOR
// Query: month (1-12), year (YYYY)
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

  // Verify student belongs to same tenant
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
  const now = new Date();
  const month = parseInt(url.searchParams.get("month") ?? String(now.getMonth() + 1), 10);
  const year = parseInt(url.searchParams.get("year") ?? String(now.getFullYear()), 10);

  if (isNaN(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: "Invalid month" }, { status: 400 });
  }
  if (isNaN(year) || year < 2000 || year > 2100) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  // Month start/end (UTC-safe for Date fields)
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0); // last day of month

  // Attendance for the selected month
  const monthAttendances = await prisma.attendance.findMany({
    where: {
      studentId,
      tenantId: tenantId!,
      date: {
        gte: monthStart,
        lte: monthEnd,
      },
    },
    orderBy: { date: "asc" },
    select: {
      id: true,
      date: true,
      status: true,
      remarks: true,
    },
  });

  // Holidays for the selected month (for calendar coloring)
  const holidays = await prisma.holiday.findMany({
    where: {
      tenantId: tenantId!,
      date: {
        gte: monthStart,
        lte: monthEnd,
      },
    },
    select: { date: true, name: true, type: true },
  });

  // Full-year attendance for running percentage
  // Use academic year if available, else calendar year
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      name: true,
      admissionNumber: true,
      class: {
        select: {
          name: true,
          academicYear: { select: { startDate: true, endDate: true, name: true } },
        },
      },
      section: { select: { name: true } },
    },
  });

  const yearStart = student?.class?.academicYear?.startDate
    ? new Date(student.class.academicYear.startDate)
    : new Date(year, 3, 1); // April 1 default for Indian academic year

  const yearEnd = student?.class?.academicYear?.endDate
    ? new Date(student.class.academicYear.endDate)
    : new Date(year + 1, 2, 31);

  const yearlyAttendance = await prisma.attendance.findMany({
    where: {
      studentId,
      tenantId: tenantId!,
      date: { gte: yearStart, lte: yearEnd },
    },
    select: { status: true },
  });

  const yearlyTotal = yearlyAttendance.length;
  const yearlyPresent = yearlyAttendance.filter((a) => a.status === "PRESENT").length;
  const yearlyLate = yearlyAttendance.filter((a) => a.status === "LATE").length;
  const yearlyAbsent = yearlyAttendance.filter((a) => a.status === "ABSENT").length;
  const yearlyHalfDay = yearlyAttendance.filter((a) => a.status === "HALF_DAY").length;

  const yearlyPct =
    yearlyTotal > 0
      ? Math.round(((yearlyPresent + yearlyLate * 0.5 + yearlyHalfDay * 0.5) / yearlyTotal) * 100)
      : null;

  // Monthly stats
  const monthlyPresent = monthAttendances.filter((a) => a.status === "PRESENT").length;
  const monthlyAbsent = monthAttendances.filter((a) => a.status === "ABSENT").length;
  const monthlyLate = monthAttendances.filter((a) => a.status === "LATE").length;
  const monthlyHalfDay = monthAttendances.filter((a) => a.status === "HALF_DAY").length;
  const monthlyTotal = monthAttendances.length;

  return NextResponse.json({
    student,
    month,
    year,
    academicYear: student?.class?.academicYear?.name ?? null,
    monthAttendances: monthAttendances.map((a) => ({
      ...a,
      date: a.date.toISOString().split("T")[0],
    })),
    holidays: holidays.map((h) => ({
      ...h,
      date: h.date.toISOString().split("T")[0],
    })),
    monthlySummary: {
      present: monthlyPresent,
      absent: monthlyAbsent,
      late: monthlyLate,
      halfDay: monthlyHalfDay,
      totalSchoolDays: monthlyTotal,
    },
    yearlySummary: {
      present: yearlyPresent,
      absent: yearlyAbsent,
      late: yearlyLate,
      halfDay: yearlyHalfDay,
      total: yearlyTotal,
      percentage: yearlyPct,
    },
  });
}
