import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-helpers";
import {
  generateCSV,
  generateExcel,
  exportResponse,
  formatDate,
  type ExportColumn,
} from "@/lib/export";

const columns: ExportColumn[] = [
  { key: "studentName", header: "Student Name" },
  { key: "admissionNo", header: "Admission No" },
  { key: "date", header: "Date" },
  { key: "status", header: "Status" },
  { key: "markedBy", header: "Marked By" },
];

export async function GET(req: NextRequest) {
  try {
    const session = await requireRole(["TENANT_ADMIN", "PROFESSOR"]);
    const tenantId = session.user.tenantId;
    if (!tenantId) {
      return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") ?? "csv") as "csv" | "xlsx";
    const classId = searchParams.get("classId");
    const sectionId = searchParams.get("sectionId");
    const month = searchParams.get("month"); // YYYY-MM

    // Build date range from month param
    let dateFilter: { gte?: Date; lt?: Date } = {};
    if (month) {
      const [year, mon] = month.split("-").map(Number);
      if (year && mon) {
        dateFilter = {
          gte: new Date(year, mon - 1, 1),
          lt: new Date(year, mon, 1),
        };
      }
    }

    // Build student filter for class/section
    const studentFilter: Record<string, unknown> = {};
    if (classId) studentFilter.classId = classId;
    if (sectionId) studentFilter.sectionId = sectionId;

    const attendances = await prisma.attendance.findMany({
      where: {
        tenantId,
        ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
        ...(Object.keys(studentFilter).length > 0
          ? { student: studentFilter }
          : {}),
      },
      include: {
        student: {
          select: { name: true, admissionNumber: true },
        },
        markedBy: {
          select: { name: true },
        },
      },
      orderBy: [{ date: "desc" }, { student: { name: "asc" } }],
    });

    const data = attendances.map((a) => ({
      studentName: a.student.name,
      admissionNo: a.student.admissionNumber,
      date: formatDate(a.date),
      status: a.status,
      markedBy: a.markedBy.name,
    }));

    if (format === "xlsx") {
      const buffer = generateExcel(data, columns, "Attendance");
      return exportResponse(buffer, "attendance-export", "xlsx");
    }

    const csv = generateCSV(data, columns);
    return exportResponse(csv, "attendance-export", "csv");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
