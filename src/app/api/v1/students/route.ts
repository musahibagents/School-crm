import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";
import { generateStudentUniqueId } from "@/lib/id-generator";
import { sendCredentialsSMS } from "@/lib/sms";
import bcrypt from "bcryptjs";
import type { Gender, BloodGroup, BoardType, Relationship } from "@prisma/client";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const classId = searchParams.get("classId");
    const sectionId = searchParams.get("sectionId");
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") ?? "1", 10);
    const pageSize = Math.min(parseInt(searchParams.get("pageSize") ?? "50", 10), 100);

    const where = {
      tenantId,
      ...(classId ? { classId } : {}),
      ...(sectionId ? { sectionId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { admissionNumber: { contains: search, mode: "insensitive" as const } },
              { uniqueId: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [students, total] = await Promise.all([
      prisma.student.findMany({
        where,
        include: {
          class: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
        },
        orderBy: { name: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.student.count({ where }),
    ]);

    return NextResponse.json({ students, total, page, pageSize });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      name?: string;
      dateOfBirth?: string;
      gender?: Gender;
      bloodGroup?: BloodGroup;
      admissionNumber?: string;
      classId?: string;
      sectionId?: string;
      address?: string;
      parentName?: string;
      parentPhone?: string;
      parentRelationship?: Relationship;
      boardType?: BoardType;
      branchId?: string;
    };

    if (
      !body.name?.trim() ||
      !body.dateOfBirth ||
      !body.gender ||
      !body.admissionNumber?.trim() ||
      !body.classId ||
      !body.parentName?.trim() ||
      !body.parentPhone?.trim() ||
      !body.branchId
    ) {
      return NextResponse.json(
        { error: "name, dateOfBirth, gender, admissionNumber, classId, branchId, parentName, and parentPhone are required" },
        { status: 400 }
      );
    }

    // Check admission number uniqueness within tenant
    const duplicate = await prisma.student.findUnique({
      where: { tenantId_admissionNumber: { tenantId, admissionNumber: body.admissionNumber.trim() } },
    });
    if (duplicate) {
      return NextResponse.json({ error: "Admission number already exists" }, { status: 409 });
    }

    // Load class + section + tenant for uniqueId generation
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
    // Default password: DDMMYYYY
    const day = String(dob.getDate()).padStart(2, "0");
    const month = String(dob.getMonth() + 1).padStart(2, "0");
    const year = String(dob.getFullYear());
    const defaultPassword = `${day}${month}${year}`;
    const academicYear = cls.academicYear.startDate.getFullYear();

    const result = await prisma.$transaction(async (tx) => {
      // Generate student uniqueId
      const uniqueId = await generateStudentUniqueId({
        tenantId,
        schoolCode: tenant.schoolCode,
        academicYear,
        board: cls.boardType,
        classNumeric: cls.numericGrade,
        sectionName,
      });

      const student = await tx.student.create({
        data: {
          tenantId,
          branchId: body.branchId!,
          classId: body.classId!,
          sectionId: body.sectionId ?? null,
          uniqueId,
          admissionNumber: body.admissionNumber!.trim(),
          name: body.name!.trim(),
          dateOfBirth: dob,
          gender: body.gender!,
          bloodGroup: body.bloodGroup ?? null,
          address: body.address?.trim() ?? null,
          boardType: body.boardType ?? cls.boardType,
          admissionDate: new Date(),
          status: "ACTIVE",
        },
      });

      // Generate parent uniqueId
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
          name: body.parentName!.trim(),
          phone: body.parentPhone!.trim(),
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
          relationship: body.parentRelationship ?? "FATHER",
          isPrimary: true,
          canApplyLeave: true,
          receivesNotifications: true,
        },
      });

      return { student, parentUser, parentUniqueId };
    });

    // Send SMS credentials (non-blocking)
    sendCredentialsSMS({
      phone: body.parentPhone!.trim(),
      name: body.parentName!.trim(),
      uniqueId: result.parentUniqueId,
      password: defaultPassword,
      schoolName: tenant.name,
    }).catch((err: unknown) =>
      console.error("[SMS] Failed to send credentials:", err)
    );

    return NextResponse.json(
      { student: result.student, message: "Student created successfully" },
      { status: 201 }
    );
  } catch (err) {
    console.error("[Students POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
