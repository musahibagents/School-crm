import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

const scheduleSessionSchema = z.object({
  tenantId: z.string(),
  classId: z.string(),
  subjectId: z.string(),
  title: z.string().min(1),
  platform: z.enum(["ZOOM", "GOOGLE_MEET", "TEAMS"]),
  meetingLink: z.string().url(),
  meetingId: z.string().optional(),
  scheduledAt: z.string().datetime(),
  durationMins: z.number().min(5).max(300),
  notes: z.string().optional(),
});

// POST /api/v1/online-classes — schedule an online class session
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "online_class:schedule")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = scheduleSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { tenantId, classId, subjectId, title, platform, meetingLink, meetingId, scheduledAt, durationMins, notes } =
    parsed.data;

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  const userId = session.user.id ?? session.user.uniqueId;

  // Get staff profile
  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true },
  });

  if (!staffProfile) {
    return NextResponse.json({ error: "Staff profile not found" }, { status: 404 });
  }

  // Verify professor is assigned to teach this subject
  if (session.user.role === "PROFESSOR") {
    const assignment = await prisma.subjectAssignment.findFirst({
      where: {
        staffProfileId: staffProfile.id,
        subjectId,
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: "Forbidden: not assigned to this subject" },
        { status: 403 }
      );
    }
  }

  const session_db = await prisma.onlineClassSession.create({
    data: {
      tenantId,
      classId,
      subjectId,
      conductedById: staffProfile.id,
      title,
      platform,
      meetingLink,
      meetingId: meetingId ?? null,
      scheduledAt: new Date(scheduledAt),
      durationMins,
      notes: notes ?? null,
      attendeeIds: [],
    },
  });

  return NextResponse.json({ success: true, session: session_db }, { status: 201 });
}

// GET /api/v1/online-classes?tenantId=&classId=
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "online_class:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId;
  const classId = searchParams.get("classId");

  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // For professors: only show sessions they conduct
  const userId = session.user.id ?? session.user.uniqueId;
  let conductedByIdFilter: string | undefined;

  if (session.user.role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId },
      select: { id: true },
    });
    if (staffProfile) {
      conductedByIdFilter = staffProfile.id;
    }
  }

  const sessions = await prisma.onlineClassSession.findMany({
    where: {
      tenantId,
      ...(classId ? { classId } : {}),
      ...(conductedByIdFilter ? { conductedById: conductedByIdFilter } : {}),
    },
    include: {
      class: { select: { name: true, numericGrade: true } },
      subject: { select: { name: true, code: true } },
      conductedBy: {
        include: { user: { select: { name: true } } },
      },
    },
    orderBy: { scheduledAt: "desc" },
  });

  return NextResponse.json({ sessions });
}

// PATCH /api/v1/online-classes — update recording URL or attendees
export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "online_class:schedule")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json() as {
    sessionId: string;
    recordingUrl?: string;
    attendeeIds?: string[];
  };

  if (!body.sessionId) {
    return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  }

  // Verify the professor owns this session
  const userId = session.user.id ?? session.user.uniqueId;
  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId, user: { tenantId: session.user.tenantId! } },
    select: { id: true },
  });

  const existingSession = await prisma.onlineClassSession.findUnique({
    where: { id: body.sessionId },
    select: { tenantId: true, conductedById: true },
  });

  if (!existingSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.tenantId !== existingSession.tenantId
  ) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  if (
    session.user.role === "PROFESSOR" &&
    staffProfile &&
    existingSession.conductedById !== staffProfile.id
  ) {
    return NextResponse.json({ error: "Forbidden: not your session" }, { status: 403 });
  }

  const updated = await prisma.onlineClassSession.update({
    where: { id: body.sessionId },
    data: {
      ...(body.recordingUrl !== undefined ? { recordingUrl: body.recordingUrl } : {}),
      ...(body.attendeeIds !== undefined ? { attendeeIds: body.attendeeIds } : {}),
    },
  });

  return NextResponse.json({ success: true, session: updated });
}
