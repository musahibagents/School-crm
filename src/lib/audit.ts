/**
 * Audit log writer.
 *
 * IMPORTANT: Mark audit entries (entityType="Mark") are append-only.
 * Never delete AuditLog rows where entityType="Mark".
 * Schools face legal liability for grade tampering.
 */

import { prisma } from "@/lib/prisma";

interface AuditParams {
  tenantId?: string;
  userId?: string;
  action: string;       // e.g. "mark.updated", "student.created"
  entityType: string;   // e.g. "Mark", "Student"
  entityId?: string;
  oldData?: unknown;
  newData?: unknown;
  ipAddress?: string;
  userAgent?: string;
}

export async function writeAuditLog(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        userId: params.userId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        oldData: params.oldData ? (params.oldData as any) : undefined,
        newData: params.newData ? (params.newData as any) : undefined,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
    });
  } catch (err) {
    // Audit failure should never break the main operation — log and continue
    console.error("[AuditLog] Failed to write audit entry:", err);
  }
}

/**
 * Specifically logs a mark change. Always include old and new values.
 * This is the legal record for grade tampering — treat it as immutable.
 */
export async function auditMarkChange(params: {
  tenantId: string;
  userId: string;
  markId: string;
  studentId: string;
  examId: string;
  subjectId: string;
  oldMarks?: number;
  newMarks: number;
  action: "mark.created" | "mark.updated";
  ipAddress?: string;
}): Promise<void> {
  await writeAuditLog({
    tenantId: params.tenantId,
    userId: params.userId,
    action: params.action,
    entityType: "Mark",
    entityId: params.markId,
    oldData:
      params.oldMarks !== undefined
        ? {
            marksObtained: params.oldMarks,
            studentId: params.studentId,
            examId: params.examId,
            subjectId: params.subjectId,
          }
        : undefined,
    newData: {
      marksObtained: params.newMarks,
      studentId: params.studentId,
      examId: params.examId,
      subjectId: params.subjectId,
    },
    ipAddress: params.ipAddress,
  });
}
