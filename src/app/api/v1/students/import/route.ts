import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";
import { generateStudentUniqueId } from "@/lib/id-generator";
import { sendCredentialsSMS } from "@/lib/sms";
import bcrypt from "bcryptjs";
import type { Gender, BloodGroup, BoardType } from "@prisma/client";

interface ImportRow {
  name: string;
  dateOfBirth: string;
  gender: string;
  admissionNumber: string;
  classId: string;
  sectionId?: string;
  bloodGroup?: string;
  address?: string;
  parentName: string;
  parentPhone: string;
  branchId: string;
  boardType?: string;
}

interface ImportError {
  row: number;
  admissionNumber?: string;
  reason: string;
}

const BATCH_SIZE = 50;

const VALID_GENDERS = ["MALE", "FEMALE", "OTHER"];
const VALID_BLOOD_GROUPS = ["A_POS", "A_NEG", "B_POS", "B_NEG", "AB_POS", "AB_NEG", "O_POS", "O_NEG"];

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as { rows?: ImportRow[] };
    if (!Array.isArray(body.rows) || body.rows.length === 0) {
      return NextResponse.json({ error: "rows array is required" }, { status: 400 });
    }

    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

    let imported = 0;
    const errors: ImportError[] = [];

    // Pre-load all classes for this tenant to avoid N+1
    const allClasses = await prisma.class.findMany({
      where: { tenantId },
      include: { academicYear: true, sections: true },
    });
    const classMap = new Map(allClasses.map((c) => [c.id, c]));

    // Pre-load all existing admission numbers for this tenant to detect duplicates
    const existingNumbers = new Set(
      (await prisma.student.findMany({ where: { tenantId }, select: { admissionNumber: true } })).map(
        (s) => s.admissionNumber
      )
    );

    // Process in batches of 50
    for (let batchStart = 0; batchStart < body.rows.length; batchStart += BATCH_SIZE) {
      const batch = body.rows.slice(batchStart, batchStart + BATCH_SIZE);

      for (let i = 0; i < batch.length; i++) {
        const rowIndex = batchStart + i + 1;
        const row = batch[i];

        // Row-level validation
        if (!row.name?.trim()) {
          errors.push({ row: rowIndex, reason: "Name is required" });
          continue;
        }
        if (!row.dateOfBirth) {
          errors.push({ row: rowIndex, admissionNumber: row.admissionNumber, reason: "Date of birth is required" });
          continue;
        }
        if (!row.gender || !VALID_GENDERS.includes(row.gender.toUpperCase())) {
          errors.push({ row: rowIndex, admissionNumber: row.admissionNumber, reason: `Invalid gender: ${row.gender}` });
          continue;
        }
        if (!row.admissionNumber?.trim()) {
          errors.push({ row: rowIndex, reason: "Admission number is required" });
          continue;
        }
        if (existingNumbers.has(row.admissionNumber.trim())) {
          errors.push({ row: rowIndex, admissionNumber: row.admissionNumber, reason: "Admission number already exists" });
          continue;
        }
        if (!row.classId || !classMap.has(row.classId)) {
          errors.push({ row: rowIndex, admissionNumber: row.admissionNumber, reason: "Invalid classId" });
          continue;
        }
        if (!row.parentName?.trim() || !row.parentPhone?.trim()) {
          errors.push({ row: rowIndex, admissionNumber: row.admissionNumber, reason: "Parent name and phone are required" });
          continue;
        }
        if (!row.branchId) {
          errors.push({ row: rowIndex, admissionNumber: row.admissionNumber, reason: "branchId is required" });
          continue;
        }

        const dob = new Date(row.dateOfBirth);
        if (isNaN(dob.getTime())) {
          errors.push({ row: rowIndex, admissionNumber: row.admissionNumber, reason: "Invalid date of birth" });
          continue;
        }

        const cls = classMap.get(row.classId)!;
        const academicYear = cls.academicYear.startDate.getFullYear();

        let sectionName = "A";
        if (row.sectionId) {
          const sec = cls.sections.find((s) => s.id === row.sectionId);
          if (sec) sectionName = sec.name;
        }

        const day = String(dob.getDate()).padStart(2, "0");
        const month = String(dob.getMonth() + 1).padStart(2, "0");
        const year = String(dob.getFullYear());
        const defaultPassword = `${day}${month}${year}`;

        try {
          await prisma.$transaction(async (tx) => {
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
                branchId: row.branchId,
                classId: row.classId,
                sectionId: row.sectionId ?? null,
                uniqueId,
                admissionNumber: row.admissionNumber.trim(),
                name: row.name.trim(),
                dateOfBirth: dob,
                gender: row.gender.toUpperCase() as Gender,
                bloodGroup: row.bloodGroup && VALID_BLOOD_GROUPS.includes(row.bloodGroup.toUpperCase())
                  ? (row.bloodGroup.toUpperCase() as BloodGroup)
                  : null,
                address: row.address?.trim() ?? null,
                boardType: (row.boardType?.toUpperCase() as BoardType) ?? cls.boardType,
                admissionDate: new Date(),
                status: "ACTIVE",
              },
            });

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
                name: row.parentName.trim(),
                phone: row.parentPhone.trim(),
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
                relationship: "FATHER",
                isPrimary: true,
                canApplyLeave: true,
                receivesNotifications: true,
              },
            });

            // Send SMS (fire-and-forget)
            sendCredentialsSMS({
              phone: row.parentPhone.trim(),
              name: row.parentName.trim(),
              uniqueId: parentUniqueId,
              password: defaultPassword,
              schoolName: tenant.name,
            }).catch((err: unknown) => console.error("[Import SMS]", err));
          });

          existingNumbers.add(row.admissionNumber.trim());
          imported++;
        } catch (err) {
          const message = err instanceof Error ? err.message : "Unknown error";
          errors.push({ row: rowIndex, admissionNumber: row.admissionNumber, reason: message });
        }
      }
    }

    return NextResponse.json({ imported, errors });
  } catch (err) {
    console.error("[Import POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
