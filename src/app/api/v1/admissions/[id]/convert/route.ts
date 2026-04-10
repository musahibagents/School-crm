import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";
import { generateStudentUniqueId } from "@/lib/id-generator";
import { sendCredentialsSMS } from "@/lib/sms";
import bcrypt from "bcryptjs";
import type { Gender, BoardType, Relationship } from "@prisma/client";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireSession();
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      classId: string;
      sectionId?: string;
      branchId: string;
      admissionNumber: string;
      gender: Gender;
      dateOfBirth: string;
      boardType?: BoardType;
      relationship?: Relationship;
    };

    if (!body.classId || !body.branchId || !body.admissionNumber?.trim() || !body.gender || !body.dateOfBirth) {
      return NextResponse.json(
        { error: "classId, branchId, admissionNumber, gender, and dateOfBirth are required" },
        { status: 400 }
      );
    }

    // Fetch the inquiry
    const inquiry = await prisma.admissionInquiry.findFirst({
      where: { id: params.id, tenantId },
    });
    if (!inquiry) return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    if (inquiry.convertedStudentId) {
      return NextResponse.json({ error: "Already converted to student" }, { status: 409 });
    }

    // Check admission number uniqueness
    const duplicate = await prisma.student.findUnique({
      where: { tenantId_admissionNumber: { tenantId, admissionNumber: body.admissionNumber.trim() } },
    });
    if (duplicate) {
      return NextResponse.json({ error: "Admission number already exists" }, { status: 409 });
    }

    const [cls, tenant] = await Promise.all([
      prisma.class.findFirst({
        where: { id: body.classId, tenantId },
        include: { academicYear: true },
      }),
      prisma.tenant.findUnique({ where: { id: tenantId } }),
    ]);

    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });
    if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

    let sectionName = "A";
    if (body.sectionId) {
      const section = await prisma.section.findUnique({ where: { id: body.sectionId } });
      if (section) sectionName = section.name;
    }

    const dob = new Date(body.dateOfBirth);
    const day = String(dob.getDate()).padStart(2, "0");
    const month = String(dob.getMonth() + 1).padStart(2, "0");
    const year = String(dob.getFullYear());
    const defaultPassword = `${day}${month}${year}`;
    const academicYear = cls.academicYear.startDate.getFullYear();

    const result = await prisma.$transaction(async (tx) => {
      const uniqueId = await generateStudentUniqueId({
        tenantId,
        schoolCode: tenant.schoolCode,
        academicYear,
        board: body.boardType ?? cls.boardType,
        classNumeric: cls.numericGrade,
        sectionName,
      });

      const student = await tx.student.create({
        data: {
          tenantId,
          branchId: body.branchId,
          classId: body.classId,
          sectionId: body.sectionId ?? null,
          uniqueId,
          admissionNumber: body.admissionNumber.trim(),
          name: inquiry.studentName,
          dateOfBirth: dob,
          gender: body.gender,
          boardType: body.boardType ?? cls.boardType,
          admissionDate: new Date(),
          status: "ACTIVE",
        },
      });

      // Create parent user
      const seqKey = `GUARDIAN_${academicYear}`;
      const seqRecord = await tx.idSequence.upsert({
        where: { tenantId_sequenceKey: { tenantId, sequenceKey: seqKey } },
        update: { lastValue: { increment: 1 } },
        create: { tenantId, sequenceKey: seqKey, lastValue: 1 },
      });
      const parentUniqueId = `${academicYear}GRD${tenant.schoolCode.toUpperCase()}${String(seqRecord.lastValue).padStart(3, "0")}`;

      const passwordHash = await bcrypt.hash(defaultPassword, 10);

      const parentUser = await tx.user.create({
        data: {
          tenantId,
          uniqueId: parentUniqueId,
          name: inquiry.parentName,
          phone: inquiry.parentPhone,
          email: inquiry.parentEmail,
          passwordHash,
          role: "PARENT",
          mustChangePassword: true,
        },
      });

      const guardian = await tx.guardianProfile.create({
        data: { userId: parentUser.id },
      });

      await tx.guardianStudent.create({
        data: {
          guardianId: guardian.id,
          studentId: student.id,
          relationship: body.relationship ?? "FATHER",
          isPrimary: true,
          canApplyLeave: true,
          receivesNotifications: true,
        },
      });

      // Mark inquiry as converted
      await tx.admissionInquiry.update({
        where: { id: params.id },
        data: {
          convertedStudentId: student.id,
          convertedAt: new Date(),
          stage: "ENROLLED",
        },
      });

      return { student, parentUniqueId };
    });

    // Send SMS credentials (fire-and-forget)
    sendCredentialsSMS({
      phone: inquiry.parentPhone,
      name: inquiry.parentName,
      uniqueId: result.parentUniqueId,
      password: defaultPassword,
      schoolName: tenant.name,
    }).catch((err: unknown) => console.error("[SMS]", err));

    return NextResponse.json(
      { student: result.student, message: "Student created from inquiry" },
      { status: 201 }
    );
  } catch (err) {
    console.error("[Convert to Student]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
