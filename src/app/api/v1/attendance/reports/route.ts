import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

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
  const type = searchParams.get("type");
  const classId = searchParams.get("classId");
  const sectionId = searchParams.get("sectionId");
  const studentId = searchParams.get("studentId");
  const month = searchParams.get("month"); // YYYY-MM
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const academicYearId = searchParams.get("academicYearId");
  const threshold = parseInt(searchParams.get("threshold") ?? "75", 10);
  const periodNumberParam = searchParams.get("periodNumber");
  const periodNumber = periodNumberParam ? parseInt(periodNumberParam, 10) : null;

  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenantId" }, { status: 400 });
  }

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // For PROFESSOR, get assigned class IDs
  let allowedClassIds: string[] | null = null;
  if (session.user.role === "PROFESSOR") {
    const userId = session.user.id ?? session.user.uniqueId;
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId },
      select: { id: true },
    });
    if (staffProfile) {
      const assignments = await prisma.subjectAssignment.findMany({
        where: { staffProfileId: staffProfile.id },
        include: { subject: { select: { classId: true } } },
      });
      allowedClassIds = Array.from(new Set(assignments.map((a) => a.subject.classId)));
    } else {
      allowedClassIds = [];
    }
  }

  // Build date range
  let dateFrom: Date | undefined;
  let dateTo: Date | undefined;

  if (month) {
    const [y, m] = month.split("-").map(Number);
    dateFrom = new Date(y!, m! - 1, 1);
    dateTo = new Date(y!, m!, 0); // last day of month
  } else if (startDate && endDate) {
    dateFrom = new Date(startDate);
    dateTo = new Date(endDate);
  }

  try {
    switch (type) {
      case "class-summary": {
        if (!classId) {
          return NextResponse.json({ error: "classId is required for class-summary" }, { status: 400 });
        }
        if (allowedClassIds && !allowedClassIds.includes(classId)) {
          return NextResponse.json({ error: "Forbidden: not assigned to this class" }, { status: 403 });
        }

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
            rollNumber: true,
            section: { select: { name: true } },
          },
          orderBy: { name: "asc" },
        });

        const attendances = await prisma.attendance.findMany({
          where: {
            tenantId,
            studentId: { in: students.map((s) => s.id) },
            ...(dateFrom && dateTo ? { date: { gte: dateFrom, lte: dateTo } } : {}),
            ...(periodNumber !== null ? { periodNumber } : {}),
          },
          select: {
            studentId: true,
            status: true,
            periodNumber: true,
            subjectId: true,
          },
        });

        // If periodNumber filter is active, also compute subject-wise breakdown
        let subjectWise: Array<{ subjectId: string; subjectName: string; present: number; total: number; percentage: number }> = [];
        if (periodNumber !== null) {
          // Fetch subject name
          const subjectIds = Array.from(new Set(attendances.map((a) => a.subjectId).filter(Boolean))) as string[];
          const subjects = subjectIds.length > 0
            ? await prisma.subject.findMany({ where: { id: { in: subjectIds } }, select: { id: true, name: true } })
            : [];
          const subjectNameMap = new Map(subjects.map((s) => [s.id, s.name]));

          const subjectMap = new Map<string, { present: number; total: number }>();
          for (const a of attendances) {
            if (!a.subjectId) continue;
            if (!subjectMap.has(a.subjectId)) subjectMap.set(a.subjectId, { present: 0, total: 0 });
            const entry = subjectMap.get(a.subjectId)!;
            entry.total++;
            if (a.status === "PRESENT" || a.status === "LATE") entry.present++;
            else if (a.status === "HALF_DAY") entry.present += 0.5;
          }

          subjectWise = Array.from(subjectMap.entries()).map(([sid, counts]) => ({
            subjectId: sid,
            subjectName: subjectNameMap.get(sid) ?? "Unknown",
            present: counts.present,
            total: counts.total,
            percentage: counts.total > 0 ? Math.round((counts.present / counts.total) * 100) : 0,
          }));
        }

        // Group by student
        const studentMap = new Map<string, { PRESENT: number; ABSENT: number; LATE: number; HALF_DAY: number; HOLIDAY: number; MEDICAL_LEAVE: number; total: number }>();
        for (const a of attendances) {
          if (!studentMap.has(a.studentId)) {
            studentMap.set(a.studentId, { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, HOLIDAY: 0, MEDICAL_LEAVE: 0, total: 0 });
          }
          const entry = studentMap.get(a.studentId)!;
          entry[a.status as keyof typeof entry]++;
          entry.total++;
        }

        const data = students.map((s) => {
          const counts = studentMap.get(s.id) ?? { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, HOLIDAY: 0, MEDICAL_LEAVE: 0, total: 0 };
          const workingDays = counts.total - counts.HOLIDAY;
          const presentDays = counts.PRESENT + counts.LATE + counts.HALF_DAY * 0.5;
          const percentage = workingDays > 0 ? Math.round((presentDays / workingDays) * 100) : 0;
          return {
            studentId: s.id,
            name: s.name,
            admissionNumber: s.admissionNumber,
            rollNumber: s.rollNumber,
            section: s.section?.name ?? "-",
            totalDays: counts.total,
            workingDays,
            present: counts.PRESENT,
            absent: counts.ABSENT,
            late: counts.LATE,
            halfDay: counts.HALF_DAY,
            medicalLeave: counts.MEDICAL_LEAVE,
            percentage,
          };
        });

        data.sort((a, b) => a.percentage - b.percentage);
        return NextResponse.json({ data, ...(subjectWise.length > 0 ? { subjectWise } : {}) });
      }

      case "monthly-trend": {
        // Get academic year date range
        let yearStart: Date;
        let yearEnd: Date;

        if (academicYearId) {
          const ay = await prisma.academicYear.findUnique({ where: { id: academicYearId } });
          if (!ay) return NextResponse.json({ error: "Academic year not found" }, { status: 404 });
          yearStart = ay.startDate;
          yearEnd = ay.endDate;
        } else {
          // Default: current academic year or last 12 months
          const currentAy = await prisma.academicYear.findFirst({
            where: { tenantId, isCurrent: true },
          });
          if (currentAy) {
            yearStart = currentAy.startDate;
            yearEnd = currentAy.endDate;
          } else {
            yearEnd = new Date();
            yearStart = new Date(yearEnd.getFullYear() - 1, yearEnd.getMonth(), 1);
          }
        }

        const classFilter = classId
          ? (allowedClassIds && !allowedClassIds.includes(classId)
            ? { classId: { in: [] as string[] } }
            : { classId })
          : allowedClassIds
            ? { classId: { in: allowedClassIds } }
            : {};

        const students = await prisma.student.findMany({
          where: { tenantId, isActive: true, status: "ACTIVE", ...classFilter },
          select: { id: true },
        });

        const attendances = await prisma.attendance.findMany({
          where: {
            tenantId,
            studentId: { in: students.map((s) => s.id) },
            date: { gte: yearStart, lte: yearEnd },
          },
          select: { date: true, status: true },
        });

        // Group by month
        const monthMap = new Map<string, { present: number; total: number }>();
        for (const a of attendances) {
          const d = new Date(a.date);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          if (!monthMap.has(key)) monthMap.set(key, { present: 0, total: 0 });
          const entry = monthMap.get(key)!;
          if (a.status !== "HOLIDAY") {
            entry.total++;
            if (a.status === "PRESENT" || a.status === "LATE") {
              entry.present++;
            } else if (a.status === "HALF_DAY") {
              entry.present += 0.5;
            }
          }
        }

        const data = Array.from(monthMap.entries())
          .map(([month, counts]) => ({
            month,
            label: new Date(month + "-01").toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
            percentage: counts.total > 0 ? Math.round((counts.present / counts.total) * 100) : 0,
            totalRecords: counts.total,
          }))
          .sort((a, b) => a.month.localeCompare(b.month));

        return NextResponse.json({ data });
      }

      case "student-detail": {
        if (!studentId) {
          return NextResponse.json({ error: "studentId is required for student-detail" }, { status: 400 });
        }

        const student = await prisma.student.findUnique({
          where: { id: studentId },
          select: {
            id: true,
            name: true,
            admissionNumber: true,
            classId: true,
            class: { select: { name: true } },
            section: { select: { name: true } },
          },
        });

        if (!student || !student.classId) {
          return NextResponse.json({ error: "Student not found" }, { status: 404 });
        }

        if (allowedClassIds && !allowedClassIds.includes(student.classId)) {
          return NextResponse.json({ error: "Forbidden: not assigned to this student's class" }, { status: 403 });
        }

        const attendances = await prisma.attendance.findMany({
          where: {
            tenantId,
            studentId,
            ...(dateFrom && dateTo ? { date: { gte: dateFrom, lte: dateTo } } : {}),
            ...(periodNumber !== null ? { periodNumber } : {}),
          },
          select: {
            date: true,
            status: true,
            remarks: true,
            periodNumber: true,
            subjectId: true,
          },
          orderBy: { date: "asc" },
        });

        // Build day-by-day and monthly summary
        const dayByDay = attendances.map((a) => ({
          date: a.date.toISOString().split("T")[0],
          status: a.status,
          remarks: a.remarks,
        }));

        const monthlySummary = new Map<string, { PRESENT: number; ABSENT: number; LATE: number; HALF_DAY: number; MEDICAL_LEAVE: number; HOLIDAY: number; total: number }>();
        for (const a of attendances) {
          const d = new Date(a.date);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          if (!monthlySummary.has(key)) {
            monthlySummary.set(key, { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, MEDICAL_LEAVE: 0, HOLIDAY: 0, total: 0 });
          }
          const entry = monthlySummary.get(key)!;
          entry[a.status as keyof typeof entry]++;
          entry.total++;
        }

        // Overall stats
        let totalPresent = 0, totalAbsent = 0, totalLate = 0, totalHalfDay = 0, totalMedicalLeave = 0, totalHoliday = 0;
        for (const a of attendances) {
          if (a.status === "PRESENT") totalPresent++;
          else if (a.status === "ABSENT") totalAbsent++;
          else if (a.status === "LATE") totalLate++;
          else if (a.status === "HALF_DAY") totalHalfDay++;
          else if (a.status === "MEDICAL_LEAVE") totalMedicalLeave++;
          else if (a.status === "HOLIDAY") totalHoliday++;
        }

        const workingDays = attendances.length - totalHoliday;
        const presentEquiv = totalPresent + totalLate + totalHalfDay * 0.5;
        const percentage = workingDays > 0 ? Math.round((presentEquiv / workingDays) * 100) : 0;

        return NextResponse.json({
          student: {
            id: student.id,
            name: student.name,
            admissionNumber: student.admissionNumber,
            className: student.class?.name,
            sectionName: student.section?.name,
          },
          dayByDay,
          monthlySummary: Array.from(monthlySummary.entries()).map(([m, counts]) => ({
            month: m,
            label: new Date(m + "-01").toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
            ...counts,
            workingDays: counts.total - counts.HOLIDAY,
            percentage: (counts.total - counts.HOLIDAY) > 0
              ? Math.round(((counts.PRESENT + counts.LATE + counts.HALF_DAY * 0.5) / (counts.total - counts.HOLIDAY)) * 100)
              : 0,
          })),
          stats: {
            totalDays: attendances.length,
            workingDays,
            present: totalPresent,
            absent: totalAbsent,
            late: totalLate,
            halfDay: totalHalfDay,
            medicalLeave: totalMedicalLeave,
            holiday: totalHoliday,
            percentage,
          },
        });
      }

      case "staff-summary": {
        if (!can(session.user.role, "attendance:read_all")) {
          return NextResponse.json({ error: "Forbidden: staff reports require admin access" }, { status: 403 });
        }

        const staffProfiles = await prisma.staffProfile.findMany({
          where: {
            user: { tenantId },
            relievingDate: null, // active staff only
          },
          select: {
            id: true,
            designation: true,
            department: true,
            user: { select: { name: true, phone: true } },
          },
        });

        const staffAttendances = await prisma.staffAttendance.findMany({
          where: {
            tenantId,
            staffProfileId: { in: staffProfiles.map((s) => s.id) },
            ...(dateFrom && dateTo ? { date: { gte: dateFrom, lte: dateTo } } : {}),
          },
          select: {
            staffProfileId: true,
            status: true,
            checkInTime: true,
          },
        });

        // Group by staff
        const staffMap = new Map<string, { PRESENT: number; ABSENT: number; LATE: number; HALF_DAY: number; total: number; lateCount: number }>();
        for (const a of staffAttendances) {
          if (!staffMap.has(a.staffProfileId)) {
            staffMap.set(a.staffProfileId, { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, total: 0, lateCount: 0 });
          }
          const entry = staffMap.get(a.staffProfileId)!;
          if (a.status === "PRESENT") entry.PRESENT++;
          else if (a.status === "ABSENT") entry.ABSENT++;
          else if (a.status === "LATE") { entry.LATE++; entry.lateCount++; }
          else if (a.status === "HALF_DAY") entry.HALF_DAY++;
          entry.total++;
        }

        const data = staffProfiles.map((sp) => {
          const counts = staffMap.get(sp.id) ?? { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, total: 0, lateCount: 0 };
          const workingDays = counts.total;
          const presentDays = counts.PRESENT + counts.LATE + counts.HALF_DAY * 0.5;
          const percentage = workingDays > 0 ? Math.round((presentDays / workingDays) * 100) : 0;
          return {
            staffProfileId: sp.id,
            name: sp.user.name,
            designation: sp.designation,
            department: sp.department ?? "-",
            phone: sp.user.phone,
            totalDays: counts.total,
            present: counts.PRESENT,
            absent: counts.ABSENT,
            late: counts.LATE,
            halfDay: counts.HALF_DAY,
            percentage,
            isConsistentlyLate: counts.lateCount >= 5,
          };
        });

        data.sort((a, b) => a.percentage - b.percentage);
        return NextResponse.json({ data });
      }

      case "defaulters": {
        const classFilter = classId
          ? (allowedClassIds && !allowedClassIds.includes(classId)
            ? { classId: { in: [] as string[] } }
            : { classId })
          : allowedClassIds
            ? { classId: { in: allowedClassIds } }
            : {};

        const students = await prisma.student.findMany({
          where: {
            tenantId,
            isActive: true,
            status: "ACTIVE",
            ...classFilter,
          },
          select: {
            id: true,
            name: true,
            admissionNumber: true,
            class: { select: { name: true } },
            section: { select: { name: true } },
            guardianStudents: {
              where: { isPrimary: true },
              include: {
                guardian: {
                  include: {
                    user: { select: { phone: true, name: true } },
                  },
                },
              },
              take: 1,
            },
          },
        });

        const attendances = await prisma.attendance.findMany({
          where: {
            tenantId,
            studentId: { in: students.map((s) => s.id) },
            ...(dateFrom && dateTo ? { date: { gte: dateFrom, lte: dateTo } } : {}),
          },
          select: {
            studentId: true,
            status: true,
          },
        });

        const studentMap = new Map<string, { present: number; absent: number; total: number; workingDays: number }>();
        for (const a of attendances) {
          if (!studentMap.has(a.studentId)) {
            studentMap.set(a.studentId, { present: 0, absent: 0, total: 0, workingDays: 0 });
          }
          const entry = studentMap.get(a.studentId)!;
          entry.total++;
          if (a.status !== "HOLIDAY") {
            entry.workingDays++;
            if (a.status === "PRESENT" || a.status === "LATE") entry.present++;
            else if (a.status === "HALF_DAY") entry.present += 0.5;
            if (a.status === "ABSENT") entry.absent++;
          }
        }

        const defaulters = students
          .map((s) => {
            const counts = studentMap.get(s.id) ?? { present: 0, absent: 0, total: 0, workingDays: 0 };
            const percentage = counts.workingDays > 0 ? Math.round((counts.present / counts.workingDays) * 100) : 100;
            const primaryGuardian = s.guardianStudents[0];
            return {
              studentId: s.id,
              name: s.name,
              admissionNumber: s.admissionNumber,
              className: s.class?.name ?? "-",
              sectionName: s.section?.name ?? "-",
              absentDays: counts.absent,
              workingDays: counts.workingDays,
              percentage,
              parentName: primaryGuardian?.guardian?.user?.name ?? "-",
              parentPhone: primaryGuardian?.guardian?.user?.phone ?? "-",
            };
          })
          .filter((s) => s.percentage < threshold && s.workingDays > 0)
          .sort((a, b) => a.percentage - b.percentage);

        return NextResponse.json({ data: defaulters, threshold });
      }

      // List classes and academic years for filters
      case "filters": {
        const classFilter = allowedClassIds ? { id: { in: allowedClassIds } } : {};
        const classes = await prisma.class.findMany({
          where: { tenantId, ...classFilter },
          include: { sections: { orderBy: { name: "asc" } } },
          orderBy: { numericGrade: "asc" },
        });

        const academicYears = await prisma.academicYear.findMany({
          where: { tenantId },
          orderBy: { startDate: "desc" },
        });

        // Get student list for search
        const studentsForSearch = await prisma.student.findMany({
          where: {
            tenantId,
            isActive: true,
            status: "ACTIVE",
            ...(allowedClassIds ? { classId: { in: allowedClassIds } } : {}),
          },
          select: {
            id: true,
            name: true,
            admissionNumber: true,
            class: { select: { name: true } },
            section: { select: { name: true } },
          },
          orderBy: { name: "asc" },
        });

        return NextResponse.json({
          classes: classes.map((c) => ({
            id: c.id,
            name: c.name,
            numericGrade: c.numericGrade,
            sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
          })),
          academicYears: academicYears.map((ay) => ({
            id: ay.id,
            name: ay.name,
            isCurrent: ay.isCurrent,
          })),
          students: studentsForSearch.map((s) => ({
            id: s.id,
            name: s.name,
            admissionNumber: s.admissionNumber,
            className: s.class?.name,
            sectionName: s.section?.name,
          })),
        });
      }

      default:
        return NextResponse.json({ error: "Invalid type. Use: class-summary | monthly-trend | student-detail | staff-summary | defaulters | filters" }, { status: 400 });
    }
  } catch (error) {
    console.error("[Attendance Reports API]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
