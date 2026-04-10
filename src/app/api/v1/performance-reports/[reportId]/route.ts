import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteParams {
  params: { reportId: string };
}

// GET /api/v1/performance-reports/[reportId]
export async function GET(req: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const report = await prisma.performanceReport.findUnique({
    where: { id: params.reportId },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          uniqueId: true,
          admissionNumber: true,
          photoUrl: true,
          dateOfBirth: true,
          rollNumber: true,
          class: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
          attendances: {
            where: {
              date: {
                gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
              },
            },
          },
          guardianStudents: {
            include: {
              guardian: {
                include: {
                  user: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!report) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  // Tenant isolation
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== report.tenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // PARENT: can only view their children's reports
  if (session.user.role === "PARENT") {
    const guardianProfile = await prisma.guardianProfile.findUnique({
      where: { userId: session.user.id! },
      include: { guardianStudents: { select: { studentId: true } } },
    });
    const childIds = guardianProfile?.guardianStudents.map((gs) => gs.studentId) ?? [];
    if (!report.studentId || !childIds.includes(report.studentId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Compute attendance percentage
  const attendances = report.student?.attendances ?? [];
  const totalDays = attendances.length;
  const presentDays = attendances.filter(
    (a) => a.status === "PRESENT" || a.status === "LATE"
  ).length;
  const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  return NextResponse.json({
    report,
    attendanceSummary: {
      totalDays,
      presentDays,
      attendancePercentage,
    },
  });
}

// PATCH /api/v1/performance-reports/[reportId]
// Used to mark report as shared with parent
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const report = await prisma.performanceReport.findUnique({
    where: { id: params.reportId },
    include: {
      student: {
        select: {
          name: true,
          guardianStudents: {
            where: { receivesReports: true },
            include: {
              guardian: {
                include: { user: { select: { id: true, name: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!report) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  // Tenant isolation
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== report.tenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Only TENANT_ADMIN can share reports
  if (session.user.role !== "TENANT_ADMIN" && session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "share") {
    // Mark as shared
    const updated = await prisma.performanceReport.update({
      where: { id: params.reportId },
      data: {
        isSharedWithParent: true,
        sharedAt: new Date(),
      },
    });

    // Create notifications for all guardians who receive reports
    const guardianStudents = report.student?.guardianStudents ?? [];
    for (const gs of guardianStudents) {
      await prisma.notification.create({
        data: {
          tenantId: report.tenantId,
          recipientId: gs.guardian.user.id,
          senderId: session.user.id!,
          type: "PERFORMANCE_REPORT",
          title: "Performance Report Available",
          message: `A new performance report for ${report.student?.name} (${report.period}) is now available. Check the parent portal to view it.`,
          data: { reportId: report.id },
          channels: ["IN_APP"],
        },
      });
    }

    return NextResponse.json({ success: true, report: updated });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
