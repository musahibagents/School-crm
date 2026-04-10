import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { renderToBuffer } from "@react-pdf/renderer";
import {
  ReportCardDocument,
  type ReportCardData,
  type ReportCardSubjectRow,
  type ReportCardExamColumn,
} from "@/components/pdf/report-card";
import React from "react";

// ─── Grade calculation (CBSE 9-point scale) ────────────────────────────────
function calculateGrade(percentage: number): string {
  if (percentage >= 91) return "A1";
  if (percentage >= 81) return "A2";
  if (percentage >= 71) return "B1";
  if (percentage >= 61) return "B2";
  if (percentage >= 51) return "C1";
  if (percentage >= 41) return "C2";
  if (percentage >= 33) return "D";
  if (percentage >= 21) return "E1";
  return "E2";
}

// ─── Build report card data for one student ──────────────────────────────────
export async function buildReportCardData(
  studentId: string,
  academicYearId: string,
  tenantId: string
): Promise<ReportCardData> {
  // Fetch student with class, section, tenant
  const student = await prisma.student.findUniqueOrThrow({
    where: { id: studentId },
    include: {
      class: true,
      section: true,
      tenant: {
        select: { name: true, address: true, city: true, phone: true, email: true },
      },
    },
  });

  const academicYear = await prisma.academicYear.findUniqueOrThrow({
    where: { id: academicYearId },
    select: { id: true, name: true, startDate: true, endDate: true },
  });

  // All exams for this academic year and the student's branch
  const exams = await prisma.exam.findMany({
    where: {
      tenantId,
      academicYearId,
      branchId: student.branchId,
    },
    orderBy: { startDate: "asc" },
    select: { id: true, name: true, examType: true },
  });

  // All subjects for student's class
  const subjects = await prisma.subject.findMany({
    where: { classId: student.classId ?? undefined },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true, maxMarks: true, passingMarks: true },
  });

  // All marks for this student, these exams
  const examIds = exams.map((e) => e.id);
  const marks = await prisma.mark.findMany({
    where: {
      tenantId,
      studentId,
      examId: { in: examIds },
    },
    select: {
      examId: true,
      subjectId: true,
      marksObtained: true,
      maxMarks: true,
      remarks: true,
    },
  });

  // Index marks: markMap[examId][subjectId]
  const markMap = new Map<string, Map<string, { obtained: number; max: number; remarks?: string | null }>>();
  for (const m of marks) {
    if (!markMap.has(m.examId)) markMap.set(m.examId, new Map());
    markMap.get(m.examId)!.set(m.subjectId, {
      obtained: Number(m.marksObtained),
      max: Number(m.maxMarks),
      remarks: m.remarks,
    });
  }

  // Build exam columns
  const examColumns: ReportCardExamColumn[] = exams.map((e) => ({
    examName: e.name,
    maxMarks: 0, // will be set per subject below — use first subject's max
  }));

  // Build subject rows
  let grandTotal = 0;
  let grandMaxTotal = 0;
  let hasFail = false;
  let allRemarks: string[] = [];

  const subjectRows: ReportCardSubjectRow[] = subjects.map((subj) => {
    const marksByExam: Record<string, number | null> = {};
    let subjTotal = 0;
    let subjMaxTotal = 0;

    for (const exam of exams) {
      const mark = markMap.get(exam.id)?.get(subj.id);
      if (mark) {
        marksByExam[exam.name] = mark.obtained;
        subjTotal += mark.obtained;
        subjMaxTotal += mark.max;
        if (mark.remarks) allRemarks.push(mark.remarks);
      } else {
        marksByExam[exam.name] = null;
      }
    }

    // Update exam column maxMarks (use subject maxMarks for display)
    for (let i = 0; i < exams.length; i++) {
      if (examColumns[i].maxMarks === 0) {
        examColumns[i].maxMarks = subj.maxMarks;
      }
    }

    const subjPercentage = subjMaxTotal > 0 ? (subjTotal / subjMaxTotal) * 100 : 0;
    const grade = calculateGrade(subjPercentage);

    if (grade === "E") hasFail = true;

    grandTotal += subjTotal;
    grandMaxTotal += subjMaxTotal;

    return {
      subjectName: subj.name,
      maxMarks: subj.maxMarks,
      marksByExam,
      total: subjTotal,
      percentage: subjPercentage,
      grade,
    };
  });

  const overallPercentage = grandMaxTotal > 0 ? (grandTotal / grandMaxTotal) * 100 : 0;
  const overallGrade = calculateGrade(overallPercentage);

  // Attendance summary for the academic year date range
  let attendanceSummary = null;
  try {
    const [totalResult, presentResult] = await Promise.all([
      prisma.attendance.count({
        where: {
          tenantId,
          studentId,
          date: { gte: academicYear.startDate, lte: academicYear.endDate },
          status: { not: "HOLIDAY" },
        },
      }),
      prisma.attendance.count({
        where: {
          tenantId,
          studentId,
          date: { gte: academicYear.startDate, lte: academicYear.endDate },
          status: { in: ["PRESENT", "LATE"] },
        },
      }),
    ]);

    if (totalResult > 0) {
      const absent = totalResult - presentResult;
      attendanceSummary = {
        totalDays: totalResult,
        present: presentResult,
        absent,
        percentage: (presentResult / totalResult) * 100,
      };
    }
  } catch {
    // Attendance data may not exist — skip
  }

  const schoolAddress = [student.tenant.address, student.tenant.city]
    .filter(Boolean)
    .join(", ");

  return {
    schoolName: student.tenant.name,
    schoolAddress: schoolAddress || undefined,
    schoolPhone: student.tenant.phone ?? undefined,
    schoolEmail: student.tenant.email ?? undefined,

    studentName: student.name,
    admissionNumber: student.admissionNumber,
    uniqueId: student.uniqueId,
    className: student.class?.name ?? "—",
    sectionName: student.section?.name ?? "—",
    rollNumber: student.rollNumber,
    dateOfBirth: new Date(student.dateOfBirth).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),

    academicYear: academicYear.name,
    examColumns,
    subjects: subjectRows,

    grandTotal,
    grandMaxTotal,
    overallPercentage,
    overallGrade,
    result: hasFail ? "FAIL" : "PASS",

    attendance: attendanceSummary,
    remarks: allRemarks.length > 0 ? allRemarks.join(". ") : undefined,
  };
}

// ─── GET /api/v1/reports/report-card ─────────────────────────────────────────
// Query: studentId, academicYearId, tenantId
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const studentId = searchParams.get("studentId");
  const academicYearId = searchParams.get("academicYearId");
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId ?? "";

  if (!studentId || !academicYearId || !tenantId) {
    return NextResponse.json(
      { error: "studentId, academicYearId, and tenantId are required" },
      { status: 400 }
    );
  }

  // Tenant isolation
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Role check: TENANT_ADMIN, PROFESSOR, or PARENT viewing own child
  const allowedRoles = ["TENANT_ADMIN", "PROFESSOR", "SUPER_ADMIN"];
  if (!allowedRoles.includes(session.user.role)) {
    // Check if PARENT is viewing their own child
    if (session.user.role === "PARENT") {
      const guardianLink = await prisma.guardianStudent.findFirst({
        where: {
          guardian: { userId: session.user.id },
          studentId,
        },
      });
      if (!guardianLink) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  try {
    const data = await buildReportCardData(studentId, academicYearId, tenantId);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdfElement = React.createElement(ReportCardDocument, data);
    const pdfBuffer = await renderToBuffer(pdfElement as any);

    const filename = `report-card-${data.admissionNumber}-${data.academicYear}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(pdfBuffer.length),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Report card generation failed:", message);
    return NextResponse.json(
      { error: "Failed to generate report card", details: message },
      { status: 500 }
    );
  }
}
