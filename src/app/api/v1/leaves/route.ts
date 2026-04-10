import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { uploadBase64, leavePhotoPath, leaveSignaturePath } from "@/lib/storage";
import { z } from "zod";

const leaveApplicationSchema = z.object({
  // tenantId is optional in body — falls back to session.user.tenantId
  tenantId: z.string().optional(),
  leaveType: z.string().min(1),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(10, "Reason must be at least 10 characters"),
  studentId: z.string().optional(),
  // Anti-misuse fields — accept either an already-uploaded URL or a base64 data URL
  photoUrl: z.string().optional(),
  photoBase64: z.string().optional(),       // from ParentLeaveForm camera capture
  signatureDataUrl: z.string().optional(),  // legacy field name
  signatureBase64: z.string().optional(),   // from ParentLeaveForm signature canvas
  signatureUrl: z.string().optional(),
  isHalfDay: z.boolean().optional(),
});

// Map any leave type string (including "OTHER") to a valid Prisma LeaveType
const LEAVE_TYPE_MAP: Record<string, "MEDICAL" | "CASUAL" | "PRIVILEGE" | "MATERNITY" | "PATERNITY" | "BEREAVEMENT" | "UNPAID"> = {
  MEDICAL: "MEDICAL",
  CASUAL: "CASUAL",
  PRIVILEGE: "PRIVILEGE",
  MATERNITY: "MATERNITY",
  PATERNITY: "PATERNITY",
  BEREAVEMENT: "BEREAVEMENT",
  UNPAID: "UNPAID",
  OTHER: "CASUAL",
};

// POST /api/v1/leaves — submit leave application
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const canApply =
    can(session.user.role, "leave:apply_self") ||
    can(session.user.role, "leave:apply_for_student");

  if (!canApply) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = leaveApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const {
    tenantId: bodyTenantId,
    leaveType,
    fromDate,
    toDate,
    reason,
    studentId,
    photoUrl: providedPhotoUrl,
    photoBase64,
    signatureDataUrl,
    signatureBase64,
    signatureUrl: providedSignatureUrl,
    isHalfDay,
  } = parsed.data;

  // Resolve tenantId: body takes precedence, fall back to session
  const tenantId = bodyTenantId ?? session.user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "Unable to resolve tenant" }, { status: 400 });
  }

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Resolve which photo/signature to use
  const hasPhoto = !!(providedPhotoUrl || photoBase64);
  const hasSignature = !!(signatureDataUrl || signatureBase64 || providedSignatureUrl);

  // Anti-misuse enforcement: PARENT role requires photo + signature + guardian link
  if (session.user.role === "PARENT") {
    // a) Photo is mandatory
    if (!hasPhoto) {
      return NextResponse.json(
        { error: "Live photo is required for parent leave applications" },
        { status: 400 }
      );
    }
    // b) Signature is mandatory
    if (!hasSignature) {
      return NextResponse.json(
        { error: "Digital signature is required for parent leave applications" },
        { status: 400 }
      );
    }
    // c) GuardianStudent link with canApplyLeave
    if (!studentId) {
      return NextResponse.json({ error: "studentId is required for parent leave" }, { status: 400 });
    }
    const guardianProfile = await prisma.guardianProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (!guardianProfile) {
      return NextResponse.json({ error: "Guardian profile not found" }, { status: 404 });
    }
    const guardianStudent = await prisma.guardianStudent.findFirst({
      where: { guardianId: guardianProfile.id, studentId, canApplyLeave: true },
    });
    if (!guardianStudent) {
      return NextResponse.json(
        { error: "You do not have permission to apply leave for this student" },
        { status: 403 }
      );
    }
  }

  // Extract IP address for audit
  const ipAddress =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    undefined;

  // Upload base64 media server-side if needed
  const uploadId = `${session.user.id}-${Date.now()}`;
  let finalPhotoUrl: string | null = providedPhotoUrl ?? null;
  let finalSignatureUrl: string | null = providedSignatureUrl ?? signatureDataUrl ?? null;

  if (photoBase64 && !finalPhotoUrl) {
    const upload = await uploadBase64("photos", leavePhotoPath(tenantId, uploadId), photoBase64, "image/jpeg");
    if (!upload.success) {
      return NextResponse.json({ error: "Photo upload failed" }, { status: 500 });
    }
    finalPhotoUrl = upload.url ?? null;
  }

  if (signatureBase64 && !finalSignatureUrl) {
    const upload = await uploadBase64("signatures", leaveSignaturePath(tenantId, uploadId), signatureBase64, "image/png");
    if (!upload.success) {
      return NextResponse.json({ error: "Signature upload failed" }, { status: 500 });
    }
    finalSignatureUrl = upload.url ?? null;
  }

  const mappedLeaveType = LEAVE_TYPE_MAP[leaveType] ?? "CASUAL";

  // --- Leave Policy Validation ---
  const leavePolicy = await prisma.leavePolicy.findUnique({
    where: {
      tenantId_leaveType: { tenantId, leaveType: mappedLeaveType },
    },
  });

  if (leavePolicy) {
    // Check half-day eligibility
    if (isHalfDay && !leavePolicy.allowHalfDay) {
      return NextResponse.json(
        { error: `Half-day is not allowed for ${mappedLeaveType} leave` },
        { status: 400 }
      );
    }

    // Calculate days for this request
    const from = new Date(fromDate);
    const to = new Date(toDate);
    const requestedDays = isHalfDay
      ? 0.5
      : Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Count already-used days this year for this leave type
    const yearStart = new Date(from.getFullYear(), 0, 1);
    const yearEnd = new Date(from.getFullYear(), 11, 31);

    const existingLeaves = await prisma.leaveApplication.findMany({
      where: {
        tenantId,
        applicantId: session.user.id!,
        leaveType: mappedLeaveType,
        status: { in: ["PENDING", "APPROVED"] },
        fromDate: { gte: yearStart },
        toDate: { lte: yearEnd },
      },
      select: { fromDate: true, toDate: true, isHalfDay: true },
    });

    const usedDays = existingLeaves.reduce((sum, l) => {
      if (l.isHalfDay) return sum + 0.5;
      return sum + Math.floor((l.toDate.getTime() - l.fromDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    }, 0);

    if (usedDays + requestedDays > leavePolicy.maxDaysPerYear) {
      return NextResponse.json(
        {
          error: `Exceeds max ${leavePolicy.maxDaysPerYear} days/year for ${mappedLeaveType} leave. Used: ${usedDays}, Requested: ${requestedDays}`,
        },
        { status: 400 }
      );
    }
  }

  const leave = await prisma.leaveApplication.create({
    data: {
      tenantId,
      applicantId: session.user.id!,
      studentId: studentId ?? null,
      leaveType: mappedLeaveType,
      fromDate: new Date(fromDate),
      toDate: new Date(toDate),
      reason,
      photoUrl: finalPhotoUrl,
      digitalSignature: finalSignatureUrl,
      ipAddress,
      isHalfDay: isHalfDay ?? false,
      status: "PENDING",
    },
  });

  return NextResponse.json({ success: true, leave }, { status: 201 });
}

// GET /api/v1/leaves — list leaves (own for staff/professor, all for admin)
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId;

  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  const isAdmin =
    session.user.role === "SUPER_ADMIN" || session.user.role === "TENANT_ADMIN";

  const leaves = await prisma.leaveApplication.findMany({
    where: {
      tenantId,
      ...(isAdmin ? {} : { applicantId: session.user.id }),
    },
    include: {
      applicant: { select: { name: true, role: true, uniqueId: true } },
      approvedBy: { select: { name: true } },
      student: { select: { name: true, admissionNumber: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ leaves });
}
