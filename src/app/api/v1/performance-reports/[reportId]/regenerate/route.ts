import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateStudentPerformanceReport,
  type StudentPerformanceData,
} from "@/lib/ai/performance-report";

interface RouteParams {
  params: { reportId: string };
}

// POST /api/v1/performance-reports/[reportId]/regenerate
// Regenerate a single student's report using AI
// Permission: TENANT_ADMIN only
export async function POST(req: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "TENANT_ADMIN" && session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existingReport = await prisma.performanceReport.findUnique({
    where: { id: params.reportId },
  });

  if (!existingReport) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  // Tenant isolation
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== existingReport.tenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!existingReport.studentId) {
    return NextResponse.json({ error: "Not a student report" }, { status: 400 });
  }

  try {
    // Fetch student data
    const student = await prisma.student.findUnique({
      where: { id: existingReport.studentId },
      include: {
        class: { select: { name: true } },
        section: { select: { name: true } },
        marks: {
          orderBy: { updatedAt: "desc" },
          take: 20,
          include: {
            subject: { select: { name: true, maxMarks: true } },
            exam: { select: { name: true, examType: true } },
          },
        },
        attendances: {
          where: {
            date: {
              gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            },
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Calculate attendance stats
    const totalDays = student.attendances.length;
    const presentDays = student.attendances.filter(
      (a) => a.status === "PRESENT" || a.status === "LATE"
    ).length;
    const attendancePercentage =
      totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

    // Prepare subject performance
    const subjectMap = new Map<
      string,
      { name: string; marks: number; maxMarks: number; percentage: number; grade: string }
    >();
    for (const mark of student.marks) {
      const subjectName = mark.subject.name;
      if (!subjectMap.has(subjectName)) {
        const obtained = Number(mark.marksObtained);
        const max = Number(mark.maxMarks);
        subjectMap.set(subjectName, {
          name: subjectName,
          marks: obtained,
          maxMarks: max,
          percentage: max > 0 ? (obtained / max) * 100 : 0,
          grade: mark.grade || "N/A",
        });
      }
    }

    const subjects = Array.from(subjectMap.values());
    const overallPercentage =
      subjects.length > 0
        ? subjects.reduce((sum, s) => sum + s.percentage, 0) / subjects.length
        : 0;

    const performanceData: StudentPerformanceData = {
      studentName: student.name,
      className: student.class?.name || "Unknown",
      sectionName: student.section?.name || "",
      period: existingReport.period,
      attendancePercentage,
      presentDays,
      totalDays,
      subjects,
      overallPercentage,
    };

    // Regenerate with AI
    const newContent = await generateStudentPerformanceReport(performanceData);

    // Update existing report
    const updated = await prisma.performanceReport.update({
      where: { id: params.reportId },
      data: {
        content: newContent,
        aiGenerated: true,
        generatedAt: new Date(),
        isSharedWithParent: false, // Reset share status on regeneration
        sharedAt: null,
      },
    });

    return NextResponse.json({ success: true, report: updated });
  } catch (error) {
    console.error("Report regeneration failed:", error);
    return NextResponse.json(
      { error: "Regeneration failed" },
      { status: 500 }
    );
  }
}
