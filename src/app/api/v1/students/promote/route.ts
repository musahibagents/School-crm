import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { promoteStudentsSchema } from "@/lib/validators/promotion";

// POST /api/v1/students/promote — bulk promote students to next class
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "student:update")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = promoteStudentsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const {
    tenantId,
    fromClassId,
    toClassId,
    toSectionId,
    fromAcademicYearId,
    toAcademicYearId,
    studentIds,
    remarks,
  } = parsed.data;

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Verify the target class exists and belongs to the tenant
  const toClass = await prisma.class.findFirst({
    where: { id: toClassId, tenantId },
  });
  if (!toClass) {
    return NextResponse.json({ error: "Target class not found" }, { status: 404 });
  }

  // Verify section if provided
  if (toSectionId) {
    const toSection = await prisma.section.findFirst({
      where: { id: toSectionId, classId: toClassId },
    });
    if (!toSection) {
      return NextResponse.json({ error: "Target section not found" }, { status: 404 });
    }
  }

  const userId = session.user.id ?? session.user.uniqueId;

  const result = await prisma.$transaction(async (tx) => {
    // Update each student's classId and sectionId
    await tx.student.updateMany({
      where: {
        id: { in: studentIds },
        tenantId,
        classId: fromClassId,
      },
      data: {
        classId: toClassId,
        sectionId: toSectionId ?? null,
      },
    });

    // Create PromotionBatch record
    const batch = await tx.promotionBatch.create({
      data: {
        tenantId,
        fromAcademicYearId,
        toAcademicYearId,
        fromClassId,
        toClassId,
        toSectionId: toSectionId ?? null,
        promotedById: userId,
        studentCount: studentIds.length,
        remarks: remarks ?? null,
      },
    });

    // Create audit log entry
    await tx.auditLog.create({
      data: {
        tenantId,
        userId,
        action: "student.promoted",
        entityType: "PromotionBatch",
        entityId: batch.id,
        newData: {
          fromClassId,
          toClassId,
          toSectionId,
          fromAcademicYearId,
          toAcademicYearId,
          studentIds,
          studentCount: studentIds.length,
        },
        ipAddress: req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? null,
        userAgent: req.headers.get("user-agent") ?? null,
      },
    });

    return { batchId: batch.id, count: studentIds.length };
  });

  return NextResponse.json({
    success: true,
    promoted: result.count,
    batchId: result.batchId,
  });
}
