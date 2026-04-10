import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/v1/ptm
// Returns upcoming PTM sessions for the authenticated parent's children's classes.
// Also accessible by TENANT_ADMIN and PROFESSOR.
export async function GET(_req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, id: userId, tenantId } = session.user;

  if (!["PARENT", "PROFESSOR", "TENANT_ADMIN", "SUPER_ADMIN"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not resolved" }, { status: 400 });
  }

  // For PARENT: find sessions for their children's classes
  if (role === "PARENT") {
    const guardianProfile = await prisma.guardianProfile.findUnique({
      where: { userId: userId! },
      include: {
        guardianStudents: {
          where: { student: { isActive: true } },
          include: {
            student: {
              select: { id: true, name: true, classId: true },
            },
          },
        },
      },
    });

    if (!guardianProfile) {
      return NextResponse.json({ sessions: [] });
    }

    const children = guardianProfile.guardianStudents.map((gs) => gs.student);
    const classIds = children.map((c) => c.classId).filter(Boolean) as string[];

    if (classIds.length === 0) {
      return NextResponse.json({ sessions: [] });
    }

    // Get class names
    const classes = await prisma.class.findMany({
      where: { id: { in: classIds }, tenantId },
      select: { id: true, name: true },
    });
    const classNameMap = new Map(classes.map((c) => [c.id, c.name]));

    const sessions = await prisma.pTMSession.findMany({
      where: {
        tenantId,
        classId: { in: classIds },
        status: { in: ["SCHEDULED", "IN_PROGRESS"] },
        scheduledDate: { gte: new Date() },
      },
      orderBy: { scheduledDate: "asc" },
    });

    // Expand sessions per child (a child may have multiple sessions)
    const expanded = sessions.flatMap((s) => {
      const relevantChildren = children.filter((c) => c.classId === s.classId);
      return relevantChildren.map((child) => ({
        id: s.id,
        title: s.title,
        scheduledDate: s.scheduledDate.toISOString(),
        startTime: s.startTime,
        endTime: s.endTime,
        venue: s.venue,
        status: s.status,
        classId: s.classId,
        className: classNameMap.get(s.classId) ?? "Unknown Class",
        studentName: child.name,
        studentId: child.id,
      }));
    });

    return NextResponse.json({ sessions: expanded });
  }

  // For TENANT_ADMIN / PROFESSOR: return all upcoming sessions for the tenant
  const sessions = await prisma.pTMSession.findMany({
    where: {
      tenantId,
      scheduledDate: { gte: new Date() },
    },
    orderBy: { scheduledDate: "asc" },
  });

  return NextResponse.json({ sessions });
}
