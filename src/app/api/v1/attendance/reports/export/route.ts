import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "attendance:read_all")) {
    return NextResponse.json({ error: "Forbidden: CSV export requires admin access" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId ?? "";
  const type = searchParams.get("type") ?? "class-summary";
  const classId = searchParams.get("classId");
  const sectionId = searchParams.get("sectionId");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const month = searchParams.get("month");

  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenantId" }, { status: 400 });
  }

  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  let dateFrom: Date | undefined;
  let dateTo: Date | undefined;

  if (month) {
    const [y, m] = month.split("-").map(Number);
    dateFrom = new Date(y!, m! - 1, 1);
    dateTo = new Date(y!, m!, 0);
  } else if (startDate && endDate) {
    dateFrom = new Date(startDate);
    dateTo = new Date(endDate);
  }

  try {
    if (type === "class-summary") {
      const students = await prisma.student.findMany({
        where: {
          tenantId,
          ...(classId ? { classId } : {}),
          ...(sectionId ? { sectionId } : {}),
          isActive: true,
          status: "ACTIVE",
        },
        select: {
          id: true,
          name: true,
          admissionNumber: true,
          rollNumber: true,
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
        orderBy: { name: "asc" },
      });

      const attendances = await prisma.attendance.findMany({
        where: {
          tenantId,
          studentId: { in: students.map((s) => s.id) },
          ...(dateFrom && dateTo ? { date: { gte: dateFrom, lte: dateTo } } : {}),
        },
        select: { studentId: true, status: true },
      });

      const studentMap = new Map<string, Record<string, number>>();
      for (const a of attendances) {
        if (!studentMap.has(a.studentId)) {
          studentMap.set(a.studentId, { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, HOLIDAY: 0, MEDICAL_LEAVE: 0, total: 0 });
        }
        const entry = studentMap.get(a.studentId)!;
        entry[a.status] = (entry[a.status] ?? 0) + 1;
        entry.total = (entry.total ?? 0) + 1;
      }

      const rows = students.map((s) => {
        const counts = studentMap.get(s.id) ?? { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, HOLIDAY: 0, MEDICAL_LEAVE: 0, total: 0 };
        const workingDays = (counts.total ?? 0) - (counts.HOLIDAY ?? 0);
        const present = (counts.PRESENT ?? 0) + (counts.LATE ?? 0) + (counts.HALF_DAY ?? 0) * 0.5;
        const pct = workingDays > 0 ? Math.round((present / workingDays) * 100) : 0;
        return [
          s.name,
          s.admissionNumber,
          s.rollNumber ?? "",
          s.class?.name ?? "",
          s.section?.name ?? "",
          String(counts.total ?? 0),
          String(workingDays),
          String(counts.PRESENT ?? 0),
          String(counts.ABSENT ?? 0),
          String(counts.LATE ?? 0),
          String(counts.HALF_DAY ?? 0),
          String(counts.MEDICAL_LEAVE ?? 0),
          `${pct}%`,
        ];
      });

      const header = ["Student Name", "Admission No", "Roll No", "Class", "Section", "Total Days", "Working Days", "Present", "Absent", "Late", "Half Day", "Medical Leave", "Attendance %"];
      const csv = [header, ...rows].map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");

      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="attendance-report-${type}-${new Date().toISOString().split("T")[0]}.csv"`,
        },
      });
    }

    if (type === "staff-summary") {
      const staffProfiles = await prisma.staffProfile.findMany({
        where: { user: { tenantId }, relievingDate: null },
        select: {
          id: true,
          designation: true,
          department: true,
          user: { select: { name: true } },
        },
      });

      const staffAttendances = await prisma.staffAttendance.findMany({
        where: {
          tenantId,
          staffProfileId: { in: staffProfiles.map((s) => s.id) },
          ...(dateFrom && dateTo ? { date: { gte: dateFrom, lte: dateTo } } : {}),
        },
        select: { staffProfileId: true, status: true },
      });

      const staffMap = new Map<string, Record<string, number>>();
      for (const a of staffAttendances) {
        if (!staffMap.has(a.staffProfileId)) {
          staffMap.set(a.staffProfileId, { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, total: 0 });
        }
        const entry = staffMap.get(a.staffProfileId)!;
        entry[a.status] = (entry[a.status] ?? 0) + 1;
        entry.total = (entry.total ?? 0) + 1;
      }

      const rows = staffProfiles.map((sp) => {
        const counts = staffMap.get(sp.id) ?? { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, total: 0 };
        const present = (counts.PRESENT ?? 0) + (counts.LATE ?? 0) + (counts.HALF_DAY ?? 0) * 0.5;
        const pct = (counts.total ?? 0) > 0 ? Math.round((present / counts.total!) * 100) : 0;
        return [
          sp.user.name,
          sp.designation,
          sp.department ?? "",
          String(counts.total ?? 0),
          String(counts.PRESENT ?? 0),
          String(counts.ABSENT ?? 0),
          String(counts.LATE ?? 0),
          String(counts.HALF_DAY ?? 0),
          `${pct}%`,
        ];
      });

      const header = ["Staff Name", "Designation", "Department", "Total Days", "Present", "Absent", "Late", "Half Day", "Attendance %"];
      const csv = [header, ...rows].map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");

      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="staff-attendance-report-${new Date().toISOString().split("T")[0]}.csv"`,
        },
      });
    }

    if (type === "defaulters") {
      const students = await prisma.student.findMany({
        where: {
          tenantId,
          isActive: true,
          status: "ACTIVE",
          ...(classId ? { classId } : {}),
        },
        select: {
          id: true,
          name: true,
          admissionNumber: true,
          class: { select: { name: true } },
          section: { select: { name: true } },
          guardianStudents: {
            where: { isPrimary: true },
            include: { guardian: { include: { user: { select: { phone: true, name: true } } } } },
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
        select: { studentId: true, status: true },
      });

      const studentMap = new Map<string, { present: number; absent: number; workingDays: number }>();
      for (const a of attendances) {
        if (!studentMap.has(a.studentId)) studentMap.set(a.studentId, { present: 0, absent: 0, workingDays: 0 });
        const entry = studentMap.get(a.studentId)!;
        if (a.status !== "HOLIDAY") {
          entry.workingDays++;
          if (a.status === "PRESENT" || a.status === "LATE") entry.present++;
          else if (a.status === "HALF_DAY") entry.present += 0.5;
          if (a.status === "ABSENT") entry.absent++;
        }
      }

      const threshold = parseInt(searchParams.get("threshold") ?? "75", 10);
      const rows = students
        .map((s) => {
          const counts = studentMap.get(s.id) ?? { present: 0, absent: 0, workingDays: 0 };
          const pct = counts.workingDays > 0 ? Math.round((counts.present / counts.workingDays) * 100) : 100;
          const pg = s.guardianStudents[0];
          return { pct, row: [s.name, s.admissionNumber, s.class?.name ?? "", s.section?.name ?? "", `${pct}%`, String(counts.absent), pg?.guardian?.user?.name ?? "", pg?.guardian?.user?.phone ?? ""], workingDays: counts.workingDays };
        })
        .filter((r) => r.pct < threshold && r.workingDays > 0)
        .sort((a, b) => a.pct - b.pct)
        .map((r) => r.row);

      const header = ["Student Name", "Admission No", "Class", "Section", "Attendance %", "Absent Days", "Parent Name", "Parent Phone"];
      const csv = [header, ...rows].map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");

      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="defaulters-report-${new Date().toISOString().split("T")[0]}.csv"`,
        },
      });
    }

    return NextResponse.json({ error: "Invalid export type" }, { status: 400 });
  } catch (error) {
    console.error("[Attendance Export API]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
