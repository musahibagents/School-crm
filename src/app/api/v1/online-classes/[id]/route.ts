import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

// GET /api/v1/online-classes/[id] — Session detail with students list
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
    include: {
      class: {
        select: {
          id: true,
          name: true,
          numericGrade: true,
          sections: { select: { id: true, name: true } },
        },
      },
      subject: { select: { id: true, name: true, code: true } },
      conductedBy: {
        include: { user: { select: { name: true, email: true } } },
      },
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
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // For professors, ensure they own this session
  if (session.user.role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId: session.user.id ?? session.user.uniqueId, user: { tenantId: session.user.tenantId! } },
      select: { id: true },
    });
    if (!staffProfile || staffProfile.id !== onlineSession.conductedById) {
      return NextResponse.json({ error: "Forbidden: not your session" }, { status: 403 });
    }
  }

  // Get students for this class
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
      section: { select: { id: true, name: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    session: {
      ...onlineSession,
      scheduledAt: onlineSession.scheduledAt.toISOString(),
      createdAt: onlineSession.createdAt.toISOString(),
      updatedAt: onlineSession.updatedAt.toISOString(),
    },
    students,
  });
}

const updateSchema = z.object({
  title: z.string().min(1).optional(),
  meetingLink: z.string().url().optional(),
  meetingId: z.string().optional().nullable(),
  scheduledAt: z.string().datetime().optional(),
  durationMins: z.number().min(5).max(300).optional(),
  notes: z.string().optional().nullable(),
  recordingUrl: z.string().url().optional().nullable(),
  attendeeIds: z.array(z.string()).optional(),
  platform: z.enum(["ZOOM", "GOOGLE_MEET", "TEAMS"]).optional(),
});

// PATCH /api/v1/online-classes/[id] — Update session details
export async function PATCH(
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
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existingSession = await prisma.onlineClassSession.findUnique({
    where: { id: params.id },
    select: { tenantId: true, conductedById: true },
  });

  if (!existingSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Tenant guard
  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.tenantId !== existingSession.tenantId
  ) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Professor can only update their own sessions
  if (session.user.role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId: session.user.id ?? session.user.uniqueId, user: { tenantId: session.user.tenantId! } },
      select: { id: true },
    });
    if (!staffProfile || staffProfile.id !== existingSession.conductedById) {
      return NextResponse.json({ error: "Forbidden: not your session" }, { status: 403 });
    }
  }

  const { title, meetingLink, meetingId, scheduledAt, durationMins, notes, recordingUrl, attendeeIds, platform } =
    parsed.data;

  const updated = await prisma.onlineClassSession.update({
    where: { id: params.id },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(meetingLink !== undefined ? { meetingLink } : {}),
      ...(meetingId !== undefined ? { meetingId } : {}),
      ...(scheduledAt !== undefined ? { scheduledAt: new Date(scheduledAt) } : {}),
      ...(durationMins !== undefined ? { durationMins } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(recordingUrl !== undefined ? { recordingUrl } : {}),
      ...(attendeeIds !== undefined ? { attendeeIds } : {}),
      ...(platform !== undefined ? { platform } : {}),
    },
  });

  return NextResponse.json({ success: true, session: updated });
}

// DELETE /api/v1/online-classes/[id] — Delete session (TENANT_ADMIN only)
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only TENANT_ADMIN and SUPER_ADMIN can delete
  if (session.user.role !== "TENANT_ADMIN" && session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden: only admins can delete sessions" }, { status: 403 });
  }

  const existingSession = await prisma.onlineClassSession.findUnique({
    where: { id: params.id },
    select: { tenantId: true },
  });

  if (!existingSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Tenant guard
  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.tenantId !== existingSession.tenantId
  ) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  await prisma.onlineClassSession.delete({ where: { id: params.id } });

  return NextResponse.json({ success: true });
}
