import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Public API — no auth required
export async function POST(request: Request) {
  const body = await request.json();

  const {
    schoolCode,
    studentName,
    dateOfBirth,
    targetClass,
    previousSchool,
    previousPercentage,
    parentName,
    parentPhone,
    parentEmail,
    address,
    source = "WEBSITE",
    qrCodeId,
  } = body;

  if (!schoolCode || !studentName || !targetClass || !parentName || !parentPhone) {
    return NextResponse.json(
      { error: "Required fields: schoolCode, studentName, targetClass, parentName, parentPhone" },
      { status: 400 }
    );
  }

  // Validate phone (Indian 10-digit)
  if (!/^[6-9]\d{9}$/.test(parentPhone)) {
    return NextResponse.json(
      { error: "Invalid phone number. Must be a 10-digit Indian mobile number." },
      { status: 400 }
    );
  }

  // Resolve tenant from schoolCode
  const tenant = await prisma.tenant.findUnique({
    where: { schoolCode: schoolCode.toUpperCase() },
    select: { id: true, name: true, isActive: true },
  });

  if (!tenant || !tenant.isActive) {
    return NextResponse.json(
      { error: "School not found or not accepting applications." },
      { status: 404 }
    );
  }

  // If qrCodeId was passed, increment scan count
  if (qrCodeId) {
    await prisma.qRCode.update({
      where: { id: qrCodeId },
      data: { scansCount: { increment: 1 } },
    }).catch(() => {
      // QR code doesn't exist or already deleted — non-blocking
    });
  }

  // Check for duplicate (same phone + same class + same school within 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const duplicate = await prisma.admissionInquiry.findFirst({
    where: {
      tenantId: tenant.id,
      parentPhone,
      targetClass,
      createdAt: { gte: thirtyDaysAgo },
    },
  });

  if (duplicate) {
    return NextResponse.json(
      { error: "An inquiry for this class was already submitted from this phone number recently." },
      { status: 409 }
    );
  }

  const inquiry = await prisma.admissionInquiry.create({
    data: {
      tenantId: tenant.id,
      studentName,
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
      targetClass,
      previousSchool: previousSchool || undefined,
      previousPercentage: previousPercentage || undefined,
      parentName,
      parentPhone,
      parentEmail: parentEmail || undefined,
      source: source as "QR_CODE" | "WALK_IN" | "WEBSITE" | "REFERRAL" | "SOCIAL_MEDIA" | "OTHER",
      qrCodeId: qrCodeId || undefined,
      stage: "INQUIRY",
      notes: address ? `Address: ${address}` : undefined,
    },
  });

  return NextResponse.json({
    success: true,
    referenceId: inquiry.id.slice(-8).toUpperCase(),
  });
}
