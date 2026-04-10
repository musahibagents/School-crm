import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const markSchema = z.object({
  status: z.enum(["PRESENT", "ABSENT"]),
});

// POST /api/v1/staff-attendance/self — staff marks own attendance for today
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, id: userId, tenantId } = session.user;

  if (role !== "PROFESSOR" && role !== "SUPPORT_STAFF") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = markSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Resolve staffProfile for this user — enforces data isolation
  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true },
  });

  if (!staffProfile) {
    return NextResponse.json({ error: "Staff profile not found" }, { status: 404 });
  }

  // Today's date at midnight UTC (matches @db.Date behaviour)
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  // Prevent duplicate for today
  const existing = await prisma.staffAttendance.findUnique({
    where: { staffProfileId_date: { staffProfileId: staffProfile.id, date: today } },
  });

  if (existing) {
    return NextResponse.json(
      { error: "Attendance already marked for today", record: existing },
      { status: 409 }
    );
  }

  const record = await prisma.staffAttendance.create({
    data: {
      tenantId,
      staffProfileId: staffProfile.id,
      date: today,
      status: parsed.data.status,
      checkInTime: parsed.data.status === "PRESENT" ? new Date() : null,
    },
  });

  return NextResponse.json({ success: true, record }, { status: 201 });
}

// GET /api/v1/staff-attendance/self?month=1&year=2026 — own monthly attendance
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, id: userId, tenantId } = session.user;

  if (role !== "PROFESSOR" && role !== "SUPPORT_STAFF") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 400 });
  }

  const { searchParams } = new URL(req.url);
  const now = new Date();
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth() + 1), 10);
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()), 10);

  if (month < 1 || month > 12 || year < 2000 || year > 2100) {
    return NextResponse.json({ error: "Invalid month or year" }, { status: 400 });
  }

  // Resolve staffProfile — data isolation: only own records
  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true },
  });

  if (!staffProfile) {
    return NextResponse.json({ error: "Staff profile not found" }, { status: 404 });
  }

  // Date range for the requested month
  const from = new Date(Date.UTC(year, month - 1, 1));
  const to = new Date(Date.UTC(year, month, 1)); // exclusive upper bound

  const records = await prisma.staffAttendance.findMany({
    where: {
      staffProfileId: staffProfile.id,
      tenantId,
      date: { gte: from, lt: to },
    },
    select: {
      date: true,
      status: true,
      checkInTime: true,
    },
    orderBy: { date: "asc" },
  });

  // Summary counts
  const presentCount = records.filter((r) => r.status === "PRESENT").length;
  const absentCount = records.filter((r) => r.status === "ABSENT").length;

  return NextResponse.json({ records, presentCount, absentCount, month, year });
}
