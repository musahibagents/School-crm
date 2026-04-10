import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyCronSecret } from "@/lib/cron-auth";

/**
 * CRON: AI Performance Report Generation
 * Schedule: Weekly on Sunday at 3 AM (0 3 * * 0) — ?period=WEEKLY
 *           Monthly on 1st — ?period=MONTHLY
 *
 * For each active tenant:
 * 1. Find students with sufficient data (attendance + marks)
 * 2. Check if report already exists for this period
 * 3. Generate a performance summary (placeholder — AI can be plugged in later)
 * 4. Store in PerformanceReport table
 */
export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const periodParam = url.searchParams.get("period") ?? "WEEKLY";
    const isWeekly = periodParam === "WEEKLY";

    const now = new Date();
    let periodLabel: string;
    let reportType: "STUDENT_WEEKLY" | "STUDENT_MONTHLY";
    let dateFrom: Date;
    let dateTo: Date;

    if (isWeekly) {
      // Previous week (Monday to Sunday)
      const dayOfWeek = now.getDay(); // 0 = Sunday
      const daysBack = dayOfWeek === 0 ? 7 : dayOfWeek;
      dateTo = new Date(now);
      dateTo.setDate(now.getDate() - daysBack); // last Sunday
      dateTo.setHours(23, 59, 59, 999);

      dateFrom = new Date(dateTo);
      dateFrom.setDate(dateTo.getDate() - 6); // Monday before that
      dateFrom.setHours(0, 0, 0, 0);

      const weekNum = Math.ceil(
        (dateFrom.getTime() -
          new Date(dateFrom.getFullYear(), 0, 1).getTime()) /
          (7 * 24 * 60 * 60 * 1000)
      );
      periodLabel = `${dateFrom.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
      reportType = "STUDENT_WEEKLY";
    } else {
      // Previous month
      const prevMonth = now.getMonth() === 0 ? 12 : now.getMonth();
      const prevYear =
        now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      dateFrom = new Date(prevYear, prevMonth - 1, 1);
      dateTo = new Date(prevYear, prevMonth, 0, 23, 59, 59, 999);
      periodLabel = `${prevYear}-${String(prevMonth).padStart(2, "0")}`;
      reportType = "STUDENT_MONTHLY";
    }

    const tenants = await prisma.tenant.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });

    let generated = 0;
    let skipped = 0;

    for (const tenant of tenants) {
      try {
        // Find active students with at least some attendance data in the period
        const students = await prisma.student.findMany({
          where: {
            tenantId: tenant.id,
            isActive: true,
            status: "ACTIVE",
            attendances: {
              some: {
                date: { gte: dateFrom, lte: dateTo },
              },
            },
          },
          include: {
            class: true,
            section: true,
          },
        });

        for (const student of students) {
          try {
            // Check if report already exists for this period
            const existing = await prisma.performanceReport.findFirst({
              where: {
                tenantId: tenant.id,
                studentId: student.id,
                reportType,
                period: periodLabel,
              },
            });

            if (existing) {
              skipped++;
              continue;
            }

            // Gather attendance stats
            const attendances = await prisma.attendance.findMany({
              where: {
                studentId: student.id,
                date: { gte: dateFrom, lte: dateTo },
              },
            });

            const totalDays = attendances.length;
            const presentDays = attendances.filter(
              (a) => a.status === "PRESENT" || a.status === "LATE"
            ).length;
            const absentDays = attendances.filter(
              (a) => a.status === "ABSENT"
            ).length;
            const attendanceRate =
              totalDays > 0
                ? Math.round((presentDays / totalDays) * 100)
                : 0;

            // Gather recent marks if any exams fell in this period
            const recentMarks = await prisma.mark.findMany({
              where: {
                tenantId: tenant.id,
                studentId: student.id,
                exam: {
                  startDate: { lte: dateTo },
                  endDate: { gte: dateFrom },
                },
              },
              include: {
                subject: { select: { name: true, maxMarks: true } },
                exam: { select: { name: true, examType: true } },
              },
            });

            const marksInfo = recentMarks.map((m) => ({
              subject: m.subject.name,
              exam: m.exam.name,
              obtained: Number(m.marksObtained),
              max: Number(m.maxMarks),
              percentage: Math.round(
                (Number(m.marksObtained) / Number(m.maxMarks)) * 100
              ),
            }));

            const avgPercentage =
              marksInfo.length > 0
                ? Math.round(
                    marksInfo.reduce((s, m) => s + m.percentage, 0) /
                      marksInfo.length
                  )
                : null;

            // ── Generate report content ────────────────────────────────
            // NOTE: Replace this section with an AI call (Anthropic SDK)
            // when ready. For now, a structured summary is generated.
            const className = student.class?.name ?? "Unknown";
            const sectionName = student.section?.name ?? "";

            let content = `Performance Report for ${student.name} (${className}${sectionName ? ` - ${sectionName}` : ""})\n`;
            content += `Period: ${periodLabel} | Type: ${isWeekly ? "Weekly" : "Monthly"}\n\n`;

            content += `ATTENDANCE: ${presentDays}/${totalDays} days present (${attendanceRate}% attendance rate). `;
            content += `${absentDays} absence(s) recorded.\n\n`;

            if (marksInfo.length > 0) {
              content += `ACADEMIC PERFORMANCE:\n`;
              for (const m of marksInfo) {
                content += `- ${m.subject} (${m.exam}): ${m.obtained}/${m.max} (${m.percentage}%)\n`;
              }
              content += `\nOverall Average: ${avgPercentage}%\n\n`;
            } else {
              content += `No exam results recorded for this period.\n\n`;
            }

            if (attendanceRate < 75) {
              content += `ATTENTION: Attendance is below 75%. Regular attendance is essential for academic progress. Please ensure the student attends school regularly.\n`;
            } else if (attendanceRate >= 90) {
              content += `Excellent attendance maintained. `;
            }

            if (avgPercentage !== null) {
              if (avgPercentage >= 80) {
                content += `Academic performance is strong. Keep up the good work!\n`;
              } else if (avgPercentage >= 60) {
                content += `Academic performance is satisfactory. Consistent effort will help improve further.\n`;
              } else if (avgPercentage >= 35) {
                content += `Academic performance needs improvement. Additional support and focused study recommended.\n`;
              } else {
                content += `Academic performance is concerning. Immediate attention and remedial support recommended.\n`;
              }
            }

            await prisma.performanceReport.create({
              data: {
                tenantId: tenant.id,
                studentId: student.id,
                reportType,
                period: periodLabel,
                aiGenerated: false, // Set true when AI is integrated
                content,
                isSharedWithParent: false,
              },
            });

            generated++;
          } catch (studentErr) {
            console.error(
              `[Cron:performance-reports] Failed for student ${student.id}:`,
              studentErr
            );
            skipped++;
          }
        }
      } catch (tenantErr) {
        console.error(
          `[Cron:performance-reports] Failed for tenant ${tenant.id}:`,
          tenantErr
        );
      }
    }

    console.log(
      `[Cron:performance-reports] Generated: ${generated}, Skipped: ${skipped}`
    );

    return NextResponse.json({
      success: true,
      period: periodLabel,
      reportType,
      generated,
      skipped,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[Cron:performance-reports] Fatal error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
