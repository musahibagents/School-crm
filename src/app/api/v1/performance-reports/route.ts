import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

// GET /api/v1/performance-reports
// Query params: tenantId, classId, sectionId, studentId, period, dateFrom, dateTo, page, limit
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId ?? "";
  const classId = searchParams.get("classId") || undefined;
  const sectionId = searchParams.get("sectionId") || undefined;
  const studentId = searchParams.get("studentId") || undefined;
  const period = searchParams.get("period") || undefined;
  const dateFrom = searchParams.get("dateFrom") || undefined;
  const dateTo = searchParams.get("dateTo") || undefined;
  const search = searchParams.get("search") || undefined;
  const page = parseInt(searchParams.get("page") || "1", 10);
  const limit = parseInt(searchParams.get("limit") || "20", 10);

  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  // Tenant isolation
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Build where clause based on role
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {
    tenantId,
    studentId: { not: null }, // Only student reports
  };

  if (classId) {
    where.student = { ...where.student, classId };
  }
  if (sectionId) {
    where.student = { ...where.student, sectionId };
  }
  if (studentId) {
    where.studentId = studentId;
  }
  if (period) {
    where.period = period;
  }
  if (dateFrom || dateTo) {
    where.generatedAt = {};
    if (dateFrom) where.generatedAt.gte = new Date(dateFrom);
    if (dateTo) where.generatedAt.lte = new Date(dateTo);
  }
  if (search) {
    where.student = {
      ...where.student,
      name: { contains: search, mode: "insensitive" },
    };
  }

  // PROFESSOR: only reports for students in classes they teach
  if (session.user.role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId: session.user.id!, user: { tenantId } },
      select: { id: true, mentorClassId: true },
    });
    if (!staffProfile) {
      return NextResponse.json({ reports: [], total: 0, page, limit });
    }

    // Get class IDs the professor is assigned to
    const assignments = await prisma.subjectAssignment.findMany({
      where: { staffProfileId: staffProfile.id },
      include: { subject: { select: { classId: true } } },
    });
    const assignedClassIds = Array.from(
      new Set(assignments.map((a) => a.subject.classId))
    );
    if (staffProfile.mentorClassId && !assignedClassIds.includes(staffProfile.mentorClassId)) {
      assignedClassIds.push(staffProfile.mentorClassId);
    }

    where.student = {
      ...where.student,
      classId: { in: assignedClassIds },
    };
  }

  // PARENT: only their children's reports
  if (session.user.role === "PARENT") {
    const guardianProfile = await prisma.guardianProfile.findUnique({
      where: { userId: session.user.id! },
      include: {
        guardianStudents: { select: { studentId: true } },
      },
    });
    if (!guardianProfile) {
      return NextResponse.json({ reports: [], total: 0, page, limit });
    }
    const childIds = guardianProfile.guardianStudents.map((gs) => gs.studentId);
    where.studentId = { in: childIds };
  }

  const [reports, total] = await Promise.all([
    prisma.performanceReport.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            uniqueId: true,
            photoUrl: true,
            class: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { generatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.performanceReport.count({ where }),
  ]);

  return NextResponse.json({
    reports,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
}
