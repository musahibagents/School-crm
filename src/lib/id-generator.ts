import { prisma } from "@/lib/prisma";
import type { BoardType } from "@prisma/client";

const BOARD_CODES: Record<BoardType, string> = {
  CBSE: "CBSE",
  ICSE: "ICSE",
  STATE: "STAT",
  IB: "IB",
  IGCSE: "IGCS",
};

/**
 * Generates a unique student ID atomically.
 *
 * Format: {YYYY}{BOARD}{CLASS_2DIG}{SECTION}{SCHOOLCODE}{SEQ_3DIG}
 * Example: 2024CBSE07ADPS001
 *
 * - YYYY:        Academic year start (e.g. 2024)
 * - BOARD:       CBSE | ICSE | STAT | IB | IGCS
 * - CLASS_2DIG:  01–12, zero-padded
 * - SECTION:     A–Z
 * - SCHOOLCODE:  Tenant's schoolCode (e.g. DPS)
 * - SEQ_3DIG:    Per class-section-year sequence (001–999)
 */
export async function generateStudentUniqueId(params: {
  tenantId: string;
  schoolCode: string;
  academicYear: number;
  board: BoardType;
  classNumeric: number;
  sectionName: string;
}): Promise<string> {
  const { tenantId, schoolCode, academicYear, board, classNumeric, sectionName } = params;

  const sequenceKey = `STUDENT_${academicYear}_${classNumeric}_${sectionName}`;
  const boardCode = BOARD_CODES[board];
  const classPadded = String(classNumeric).padStart(2, "0");

  const result = await prisma.$transaction(async (tx) => {
    const seq = await tx.idSequence.upsert({
      where: { tenantId_sequenceKey: { tenantId, sequenceKey } },
      update: { lastValue: { increment: 1 } },
      create: { tenantId, sequenceKey, lastValue: 1 },
    });
    return seq.lastValue;
  });

  const seqPadded = String(result).padStart(3, "0");
  return `${academicYear}${boardCode}${classPadded}${sectionName.toUpperCase()}${schoolCode.toUpperCase()}${seqPadded}`;
}

/**
 * Generates a unique staff/professor ID atomically.
 *
 * Format: {YYYY}{INITIALS_3CHAR}{SCHOOLCODE}{SEQ_3DIG}
 * Example: 2024RSDPS001
 *
 * - YYYY:         Year of joining
 * - INITIALS:     First 2 chars of first name + first char of last name
 * - SCHOOLCODE:   Tenant's schoolCode
 * - SEQ_3DIG:     Per tenant-year sequence
 */
export async function generateStaffUniqueId(params: {
  tenantId: string;
  schoolCode: string;
  fullName: string;
  year: number;
}): Promise<string> {
  const { tenantId, schoolCode, fullName, year } = params;

  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? "";
  const lastName = parts[parts.length - 1] ?? "";
  const initials = (
    (firstName[0] ?? "") +
    (firstName[1] ?? "") +
    (lastName[0] ?? "")
  )
    .toUpperCase()
    .replace(/[^A-Z]/g, "X")
    .padEnd(3, "X")
    .slice(0, 3);

  const sequenceKey = `STAFF_${year}`;

  const result = await prisma.$transaction(async (tx) => {
    const seq = await tx.idSequence.upsert({
      where: { tenantId_sequenceKey: { tenantId, sequenceKey } },
      update: { lastValue: { increment: 1 } },
      create: { tenantId, sequenceKey, lastValue: 1 },
    });
    return seq.lastValue;
  });

  const seqPadded = String(result).padStart(3, "0");
  return `${year}${initials}${schoolCode.toUpperCase()}${seqPadded}`;
}

/**
 * Generates a receipt number for fee payments.
 * Format: {SCHOOLCODE}-{YYYYMMDD}-{SEQ_4DIG}
 * Example: DPS-20240901-0042
 */
export async function generateReceiptNumber(params: {
  tenantId: string;
  schoolCode: string;
}): Promise<string> {
  const { tenantId, schoolCode } = params;
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "");
  const sequenceKey = `RECEIPT_${dateStr}`;

  const result = await prisma.$transaction(async (tx) => {
    const seq = await tx.idSequence.upsert({
      where: { tenantId_sequenceKey: { tenantId, sequenceKey } },
      update: { lastValue: { increment: 1 } },
      create: { tenantId, sequenceKey, lastValue: 1 },
    });
    return seq.lastValue;
  });

  const seqPadded = String(result).padStart(4, "0");
  return `${schoolCode.toUpperCase()}-${dateStr}-${seqPadded}`;
}
