import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import {
  generateStudentPerformanceReport,
  type StudentPerformanceData,
} from "@/lib/ai/performance-report";
import { z } from "zod";

const generateSchema = z.object({
  tenantId: z.string(),
  classId: z.string(),
  sectionId: z.string().optional(),
  period: z.enum(["WEEKLY", "MONTHLY"]),
});

// POST /api/v1/performance-reports/generate
// Trigger AI report generation for an entire class/section
// Permission: TENANT_ADMIN only
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "ai:performance_report") || session.user.role === "PROFESSOR") {
    // Only TENANT_ADMIN can bulk-generate
    return NextResponse.json({ error: "Forbidden: only admins can generate reports" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = generateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { tenantId, classId, sectionId, period } = parsed.data;

  // Tenant isolation
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    // 1. Fetch all active students in the class/section
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const studentWhere: any = {
      tenantId,
      classId,
      isActive: true,
      status: "ACTIVE",
    };
    if (sectionId) {
      studentWhere.sectionId = sectionId;
    }

    const students = await prisma.student.findMany({
      where: studentWhere,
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
              gte: new Date(
                Date.now() - (period === "WEEKLY" ? 7 : 30) * 24 * 60 * 60 * 1000
              ),
            },
          },
        },
      },
    });

    if (students.length === 0) {
      return NextResponse.json(
        { error: "No active students found in the selected class/section" },
        { status: 404 }
      );
    }

    // Determine report type and period string
    const now = new Date();
    const reportType = period === "WEEKLY" ? "STUDENT_WEEKLY" : "STUDENT_MONTHLY";
    const periodString =
      period === "WEEKLY"
        ? `Week ${getWeekNumber(now)} (${formatDateShort(getWeekStart(now))}-${formatDateShort(now)})`
        : `${now.toLocaleString("default", { month: "long" })} ${now.getFullYear()}`;

    let generated = 0;
    let failed = 0;

    // 2. Process each student
    // NOTE: For large classes (40+ students), this can take significant time.
    // Future improvement: use a background job queue (e.g., BullMQ) for async processing.
    for (const student of students) {
      try {
        // Calculate attendance stats
        const totalDays = student.attendances.length;
        const presentDays = student.attendances.filter(
          (a) => a.status === "PRESENT" || a.status === "LATE"
        ).length;
        const attendancePercentage =
          totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

        // Prepare subject performance data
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

        // Skip students with no marks data
        if (subjects.length === 0 && totalDays === 0) {
          continue;
        }

        const performanceData: StudentPerformanceData = {
          studentName: student.name,
          className: student.class?.name || "Unknown",
          sectionName: student.section?.name || "",
          period: periodString,
          attendancePercentage,
          presentDays,
          totalDays,
          subjects,
          overallPercentage,
        };

        // 3. Call AI generation
        const reportContent = await generateStudentPerformanceReport(performanceData);

        // 4. Store in DB
        await prisma.performanceReport.create({
          data: {
            tenantId,
            studentId: student.id,
            reportType: reportType as "STUDENT_WEEKLY" | "STUDENT_MONTHLY",
            period: periodString,
            content: reportContent,
            aiGenerated: true,
            generatedAt: now,
          },
        });

        generated++;
      } catch (err) {
        console.error(
          `Performance report generation failed for student ${student.id}:`,
          err
        );
        failed++;
      }
    }

    return NextResponse.json({
      success: true,
      generated,
      failed,
      total: students.length,
    });
  } catch (error) {
    console.error("Performance report generation error:", error);
    return NextResponse.json(
      { error: "Report generation failed" },
      { status: 500 }
    );
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getWeekNumber(date: Date): number {
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const diff = date.getTime() - startOfYear.getTime();
  return Math.ceil(diff / (7 * 24 * 60 * 60 * 1000));
}

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

function formatDateShort(date: Date): string {
  return date.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}
