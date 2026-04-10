import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

const attendanceSchema = z.object({
  attendeeIds: z.array(z.string()).min(0),
});

// GET /api/v1/online-classes/[id]/attendance
// Returns the attendance data for a session including student details.
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "online_class:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const onlineSession = await prisma.onlineClassSession.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      tenantId: true,
      classId: true,
      attendeeIds: true,
      conductedById: true,
    },
  });

  if (!onlineSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Tenant guard
  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.tenantId !== onlineSession.tenantId
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Get all students in this class
  const students = await prisma.student.findMany({
    where: {
      classId: onlineSession.classId,
      tenantId: onlineSession.tenantId,
      isActive: true,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      uniqueId: true,
      admissionNumber: true,
      rollNumber: true,
      section: { select: { name: true } },
    },
    orderBy: { name: "asc" },
  });

  const attendance = students.map((s) => ({
    ...s,
    sectionName: s.section?.name ?? null,
    attended: onlineSession.attendeeIds.includes(s.uniqueId),
  }));

  return NextResponse.json({
    sessionId: onlineSession.id,
    totalStudents: students.length,
    attendedCount: onlineSession.attendeeIds.length,
    attendance,
  });
}

// POST /api/v1/online-classes/[id]/attendance
// Records which student IDs attended the online class session.
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "online_class:schedule")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = attendanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const onlineSession = await prisma.onlineClassSession.findUnique({
    where: { id: params.id },
    select: { id: true, tenantId: true, conductedById: true },
  });

  if (!onlineSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Tenant guard
  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.tenantId !== onlineSession.tenantId
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Professor can only update sessions they conduct
  if (session.user.role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId: session.user.id ?? session.user.uniqueId, user: { tenantId: session.user.tenantId! } },
      select: { id: true },
    });
    if (!staffProfile || staffProfile.id !== onlineSession.conductedById) {
      return NextResponse.json({ error: "Forbidden: not your session" }, { status: 403 });
    }
  }

  const updated = await prisma.onlineClassSession.update({
    where: { id: params.id },
    data: { attendeeIds: parsed.data.attendeeIds },
  });

  return NextResponse.json({ success: true, attendeeCount: updated.attendeeIds.length });
}
