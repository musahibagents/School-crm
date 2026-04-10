import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-helpers";
import {
  generateCSV,
  generateExcel,
  exportResponse,
  toNumber,
  type ExportColumn,
} from "@/lib/export";

const columns: ExportColumn[] = [
  { key: "studentName", header: "Student Name" },
  { key: "admissionNo", header: "Admission No" },
  { key: "subject", header: "Subject" },
  { key: "exam", header: "Exam" },
  { key: "marksObtained", header: "Marks Obtained" },
  { key: "totalMarks", header: "Total Marks" },
  { key: "percentage", header: "Percentage" },
  { key: "grade", header: "Grade" },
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
    const examId = searchParams.get("examId");
    const classId = searchParams.get("classId");

    const marks = await prisma.mark.findMany({
      where: {
        tenantId,
        ...(examId ? { examId } : {}),
        ...(classId ? { student: { classId } } : {}),
      },
      include: {
        student: {
          select: { name: true, admissionNumber: true },
        },
        subject: {
          select: { name: true },
        },
        exam: {
          select: { name: true },
        },
      },
      orderBy: [
        { exam: { name: "asc" } },
        { student: { name: "asc" } },
        { subject: { name: "asc" } },
      ],
    });

    const data = marks.map((m) => {
      const obtained = toNumber(m.marksObtained);
      const total = toNumber(m.maxMarks);
      const pct =
        typeof obtained === "number" && typeof total === "number" && total > 0
          ? Math.round((obtained / total) * 10000) / 100
          : "";

      return {
        studentName: m.student.name,
        admissionNo: m.student.admissionNumber,
        subject: m.subject.name,
        exam: m.exam.name,
        marksObtained: obtained,
        totalMarks: total,
        percentage: pct,
        grade: m.grade ?? "",
      };
    });

    if (format === "xlsx") {
      const buffer = generateExcel(data, columns, "Marks");
      return exportResponse(buffer, "marks-export", "xlsx");
    }

    const csv = generateCSV(data, columns);
    return exportResponse(csv, "marks-export", "csv");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
