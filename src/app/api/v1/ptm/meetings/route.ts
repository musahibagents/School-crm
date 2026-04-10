import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const bookingSchema = z.object({
  sessionId: z.string().min(1),
  studentId: z.string().min(1),
  slotTime: z.string().regex(/^\d{2}:\d{2}$/, "slotTime must be HH:MM"),
});

// GET /api/v1/ptm/meetings
// Returns PTM meetings booked by the authenticated parent.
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

  let meetings;

  if (role === "PARENT") {
    // Only return meetings booked by this guardian
    meetings = await prisma.pTMMeeting.findMany({
      where: { guardianUserId: userId! },
      include: {
        session: {
          select: {
            id: true,
            title: true,
            scheduledDate: true,
            venue: true,
            tenantId: true,
          },
        },
      },
      orderBy: { session: { scheduledDate: "desc" } },
    });

    // Filter to this tenant only (via session data)
    meetings = meetings.filter((m) => m.session.tenantId === tenantId);
  } else {
    // Admin/professor can see all meetings for their tenant
    meetings = await prisma.pTMMeeting.findMany({
      where: {
        session: { tenantId },
      },
      include: {
        session: {
          select: {
            id: true,
            title: true,
            scheduledDate: true,
            venue: true,
            tenantId: true,
          },
        },
      },
      orderBy: { session: { scheduledDate: "desc" } },
    });
  }

  // Look up student names separately to keep query simple
  const studentIds = Array.from(new Set(meetings.map((m) => m.studentId)));
  const students = await prisma.student.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, name: true },
  });
  const studentNameMap = new Map(students.map((s) => [s.id, s.name]));

  const result = meetings.map((m) => ({
    id: m.id,
    sessionId: m.sessionId,
    sessionTitle: m.session.title,
    studentName: studentNameMap.get(m.studentId) ?? "Unknown",
    slotTime: m.slotTime,
    scheduledDate: m.session.scheduledDate.toISOString(),
    venue: m.session.venue,
    status: m.status,
    durationMinutes: m.durationMinutes,
  }));

  return NextResponse.json({ meetings: result });
}

// POST /api/v1/ptm/meetings
// Book a PTM slot. PARENT role only.
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, id: userId, tenantId } = session.user;

  if (role !== "PARENT") {
    return NextResponse.json({ error: "Only parents can book PTM slots" }, { status: 403 });
  }

  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not resolved" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = bookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { sessionId, studentId, slotTime } = parsed.data;

  // Verify the PTM session belongs to this tenant
  const ptmSession = await prisma.pTMSession.findFirst({
    where: { id: sessionId, tenantId },
  });
  if (!ptmSession) {
    return NextResponse.json({ error: "PTM session not found" }, { status: 404 });
  }

  if (ptmSession.status !== "SCHEDULED") {
    return NextResponse.json({ error: "PTM session is no longer accepting bookings" }, { status: 409 });
  }

  // Verify guardian-student link
  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId: userId! },
    select: { id: true },
  });
  if (!guardianProfile) {
    return NextResponse.json({ error: "Guardian profile not found" }, { status: 404 });
  }

  const link = await prisma.guardianStudent.findFirst({
    where: { guardianId: guardianProfile.id, studentId },
  });
  if (!link) {
    return NextResponse.json({ error: "You are not linked to this student" }, { status: 403 });
  }

  // Check if this student already has a booking for this session
  const existing = await prisma.pTMMeeting.findFirst({
    where: { sessionId, studentId },
  });
  if (existing) {
    return NextResponse.json(
      { error: "A booking already exists for this student in this session" },
      { status: 409 }
    );
  }

  // Check if the requested slot is already taken by another student in the same session
  const slotTaken = await prisma.pTMMeeting.findFirst({
    where: { sessionId, slotTime },
  });
  if (slotTaken) {
    return NextResponse.json(
      { error: "This time slot is already booked. Please choose another." },
      { status: 409 }
    );
  }

  // Validate slotTime is within session hours
  const [sh, sm] = ptmSession.startTime.split(":").map(Number);
  const [eh, em] = ptmSession.endTime.split(":").map(Number);
  const [bh, bm] = slotTime.split(":").map(Number);
  const sessionStart = sh * 60 + sm;
  const sessionEnd = eh * 60 + em;
  const bookingStart = bh * 60 + bm;
  if (bookingStart < sessionStart || bookingStart + 15 > sessionEnd) {
    return NextResponse.json({ error: "Slot time is outside session hours" }, { status: 400 });
  }

  const meeting = await prisma.pTMMeeting.create({
    data: {
      sessionId,
      studentId,
      guardianUserId: userId!,
      slotTime,
      durationMinutes: 15,
      status: "CONFIRMED",
    },
  });

  return NextResponse.json({ success: true, meeting }, { status: 201 });
}
