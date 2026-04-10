import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from "date-fns";
import Link from "next/link";
import { ArrowLeft, CalendarDays, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AttendanceCalendar } from "@/components/attendance/attendance-calendar";

interface PageProps {
  params: Promise<{ schoolCode: string; studentId: string }>;
  searchParams: Promise<{ month?: string; year?: string }>;
}

export default async function StudentAttendancePage({ params, searchParams }: PageProps) {
  const { schoolCode, studentId } = await params;
  const resolvedSearchParams = await searchParams;
  const session = await requireRole(["PARENT"]);
  const userId = session.user.id!;
  const tenantId = session.user.tenantId!;

  // Verify GuardianStudent link
  const link = await prisma.guardianStudent.findFirst({
    where: {
      guardian: { userId },
      studentId: studentId,
    },
    include: {
      student: {
        include: {
          class: { include: { academicYear: true } },
          section: true,
        },
      },
    },
  });

  if (!link) redirect(`/schools/${schoolCode}/parent/dashboard`);

  const student = link.student;
  if (student.tenantId !== tenantId) redirect(`/schools/${schoolCode}/parent/dashboard`);

  const now = new Date();
  const viewYear = parseInt(resolvedSearchParams.year ?? String(now.getFullYear()), 10);
  const viewMonth = parseInt(resolvedSearchParams.month ?? String(now.getMonth() + 1), 10);
  const viewDate = new Date(viewYear, viewMonth - 1, 1);
  const monthStart = startOfMonth(viewDate);
  const monthEnd = endOfMonth(viewDate);

  const [attendances, holidays] = await Promise.all([
    prisma.attendance.findMany({
      where: { studentId: studentId, tenantId, date: { gte: monthStart, lte: monthEnd } },
      orderBy: { date: "asc" },
    }),
    prisma.holiday.findMany({
      where: { tenantId, date: { gte: monthStart, lte: monthEnd } },
      select: { date: true, name: true },
    }),
  ]);

  // Academic-year running attendance
  const academicYearStart = student.class?.academicYear?.startDate
    ? new Date(student.class.academicYear.startDate)
    : new Date(viewYear, 3, 1);
  const academicYearEnd = student.class?.academicYear?.endDate
    ? new Date(student.class.academicYear.endDate)
    : new Date(viewYear + 1, 2, 31);

  const yearAttendances = await prisma.attendance.findMany({
    where: { studentId: studentId, tenantId, date: { gte: academicYearStart, lte: academicYearEnd } },
    select: { status: true },
  });

  const yearlyTotal = yearAttendances.filter((a) => a.status !== "HOLIDAY").length;
  const yearlyPresent = yearAttendances.filter((a) => a.status === "PRESENT").length;
  const yearlyLate = yearAttendances.filter((a) => a.status === "LATE").length;
  const yearlyHalfDay = yearAttendances.filter((a) => a.status === "HALF_DAY").length;
  const yearlyPct = yearlyTotal > 0
    ? Math.round(((yearlyPresent + yearlyLate * 0.5 + yearlyHalfDay * 0.5) / yearlyTotal) * 100)
    : null;

  // Monthly stats
  const presentCount = attendances.filter((a) => a.status === "PRESENT").length;
  const absentCount = attendances.filter((a) => a.status === "ABSENT").length;
  const lateCount = attendances.filter((a) => a.status === "LATE").length;
  const halfDayCount = attendances.filter((a) => a.status === "HALF_DAY").length;
  const totalSchoolDays = attendances.filter((a) => a.status !== "HOLIDAY").length;
  const monthlyPct = totalSchoolDays > 0
    ? Math.round(((presentCount + lateCount * 0.5 + halfDayCount * 0.5) / totalSchoolDays) * 100)
    : 0;

  const absentDates = attendances
    .filter((a) => a.status === "ABSENT")
    .map((a) => format(new Date(a.date), "EEE, d MMM yyyy"));

  // Navigation
  const prev = subMonths(viewDate, 1);
  const next = addMonths(viewDate, 1);
  const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth() + 1;
  const prevUrl = `?year=${prev.getFullYear()}&month=${prev.getMonth() + 1}`;
  const nextUrl = `?year=${next.getFullYear()}&month=${next.getMonth() + 1}`;

  // Serialise for client component
  const attendanceDays = attendances.map((a) => ({
    date: format(new Date(a.date), "yyyy-MM-dd"),
    status: a.status as "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "HOLIDAY" | "MEDICAL_LEAVE",
  }));
  const holidayDays = holidays.map((h) => ({
    date: format(new Date(h.date), "yyyy-MM-dd"),
    name: h.name,
  }));

  const studentClassName = [student.class?.name, student.section?.name].filter(Boolean).join(" - ");
  const academicYearName = student.class?.academicYear?.name;

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Breadcrumb ─────────────────────────────── */}
      <Link
        href={`/schools/${schoolCode}/parent/dashboard`}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground w-fit transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      {/* ── Page Header ─────────────────────────────── */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-green-100 flex items-center justify-center">
              <CalendarDays className="h-5 w-5 text-green-600" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold font-display text-foreground">{student.name}</h1>
                  <p className="text-sm text-muted-foreground">
                    {studentClassName} &bull; Adm. No: {student.admissionNumber}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Attendance Report</p>
                </div>
                {yearlyPct !== null && (
                  <div className="shrink-0 text-right">
                    <p className={`text-2xl font-bold ${
                      yearlyPct >= 75 ? "text-green-600" : yearlyPct >= 60 ? "text-yellow-600" : "text-red-600"
                    }`}>
                      {yearlyPct}%
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Running{academicYearName ? ` (${academicYearName})` : ""}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Low Attendance Warning ───────────────── */}
      {yearlyPct !== null && yearlyPct < 75 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-sm text-amber-800">
                <span className="font-semibold">Attendance below 75%</span> — Your child&apos;s
                attendance is {yearlyPct}% for the academic year. This may affect exam eligibility.
                Please contact the school office.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Monthly Summary Cards ────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className={monthlyPct >= 75 ? "bg-green-50 border-green-100" : "bg-red-50 border-red-100"}>
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">{format(viewDate, "MMM")} Attendance</p>
            <p className={`text-2xl font-bold ${monthlyPct >= 75 ? "text-green-600" : "text-red-600"}`}>
              {monthlyPct}%
            </p>
          </CardContent>
        </Card>
        <Card className="bg-green-50 border-green-100">
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Present</p>
            <p className="text-2xl font-bold text-green-600">{presentCount}</p>
          </CardContent>
        </Card>
        <Card className="bg-red-50 border-red-100">
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">Absent</p>
            <p className="text-2xl font-bold text-red-600">{absentCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">School Days</p>
            <p className="text-2xl font-bold text-foreground">{totalSchoolDays}</p>
          </CardContent>
        </Card>
      </div>

      {(lateCount > 0 || halfDayCount > 0) && (
        <div className="flex gap-3">
          {lateCount > 0 && (
            <Badge className="bg-amber-100 text-amber-800 text-sm px-3 py-1">
              Late: {lateCount}
            </Badge>
          )}
          {halfDayCount > 0 && (
            <Badge className="bg-orange-100 text-orange-800 text-sm px-3 py-1">
              Half Day: {halfDayCount}
            </Badge>
          )}
        </div>
      )}

      {/* ── Calendar ─────────────────────────────── */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-muted">
          <Button variant="ghost" size="sm" asChild>
            <Link href={prevUrl}>
              &larr; {format(prev, "MMM")}
            </Link>
          </Button>
          <h2 className="font-semibold text-foreground">{format(viewDate, "MMMM yyyy")}</h2>
          {!isCurrentMonth ? (
            <Button variant="ghost" size="sm" asChild>
              <Link href={nextUrl}>
                {format(next, "MMM")} &rarr;
              </Link>
            </Button>
          ) : (
            <span className="px-3 py-1.5 text-sm text-muted-foreground">
              {format(next, "MMM")} &rarr;
            </span>
          )}
        </div>
        <CardContent className="p-5">
          <AttendanceCalendar
            month={viewMonth}
            year={viewYear}
            attendances={attendanceDays}
            holidays={holidayDays}
          />
        </CardContent>
      </Card>

      {/* ── Absent Dates ─────────────────────────── */}
      {absentDates.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-foreground mb-3">
              Your child was absent on:
            </h3>
            <div className="flex flex-wrap gap-2">
              {absentDates.map((d) => (
                <Badge key={d} className="bg-red-100 text-red-800">
                  {d}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
