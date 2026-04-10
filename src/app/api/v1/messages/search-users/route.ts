import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { UserRole } from "@prisma/client";

// GET /api/v1/messages/search-users?q=name&role=PARENT
// For teachers: search parents. For parents: search teachers of their children.
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: userId, tenantId, role } = session.user;
  if (!tenantId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const targetRole = url.searchParams.get("role") as UserRole | null;

  if (role === "PROFESSOR" || role === "TENANT_ADMIN") {
    // Search parents by name
    const users = await prisma.user.findMany({
      where: {
        tenantId,
        role: targetRole ?? "PARENT",
        isActive: true,
        name: { contains: q, mode: "insensitive" },
      },
      select: { id: true, name: true, role: true, uniqueId: true },
      take: 20,
    });
    return NextResponse.json({ users });
  }

  if (role === "PARENT") {
    // Find teachers of their children
    // GuardianProfile -> GuardianStudent -> Student -> class -> Subject -> SubjectAssignment -> StaffProfile -> User
    const guardian = await prisma.guardianProfile.findUnique({
      where: { userId: userId! },
      select: {
        guardianStudents: {
          select: {
            student: {
              select: {
                classId: true,
              },
            },
          },
        },
      },
    });

    if (!guardian) {
      return NextResponse.json({ users: [] });
    }

    const classIdSet = new Set(
      guardian.guardianStudents
        .map((gs) => gs.student.classId)
        .filter(Boolean) as string[]
    );
    const classIds = Array.from(classIdSet);

    if (classIds.length === 0) {
      return NextResponse.json({ users: [] });
    }

    // Find staff assigned to subjects in those classes
    const assignments = await prisma.subjectAssignment.findMany({
      where: {
        subject: { classId: { in: classIds }, tenantId },
      },
      select: {
        staffProfile: {
          select: {
            user: {
              select: { id: true, name: true, role: true, uniqueId: true },
            },
          },
        },
      },
    });

    const teacherMap = new Map<string, { id: string; name: string; role: string; uniqueId: string }>();
    for (const a of assignments) {
      const u = a.staffProfile.user;
      if (u.name.toLowerCase().includes(q.toLowerCase())) {
        teacherMap.set(u.id, u);
      }
    }

    return NextResponse.json({ users: Array.from(teacherMap.values()).slice(0, 20) });
  }

  return NextResponse.json({ users: [] });
}
