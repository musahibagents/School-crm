import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/v1/fees
// Auth: PARENT only
// Returns: all FeePayment records for linked students, grouped by student
export async function GET(_req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, tenantId, id: userId } = session.user;

  if (role !== "PARENT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Get all linked students for this guardian
  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId: userId! },
    include: {
      guardianStudents: {
        where: { student: { isActive: true, tenantId: tenantId! } },
        include: {
          student: {
            select: {
              id: true,
              name: true,
              admissionNumber: true,
              uniqueId: true,
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!guardianProfile) {
    return NextResponse.json({ error: "Guardian profile not found" }, { status: 404 });
  }

  const studentIds = guardianProfile.guardianStudents.map((gs) => gs.studentId);

  if (studentIds.length === 0) {
    return NextResponse.json({ students: [] });
  }

  // Fetch all fee payments for linked students
  const payments = await prisma.feePayment.findMany({
    where: {
      studentId: { in: studentIds },
      tenantId: tenantId!,
    },
    include: {
      feeStructure: {
        select: {
          id: true,
          name: true,
          feeType: true,
          frequency: true,
          amount: true,
          dueDate: true,
          academicYear: { select: { id: true, name: true } },
        },
      },
      student: {
        select: {
          id: true,
          name: true,
          admissionNumber: true,
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
      },
    },
    orderBy: [{ studentId: "asc" }, { dueDate: "asc" }],
  });

  const now = new Date();

  // Group by student
  const studentMap = new Map<string, {
    student: {
      id: string;
      name: string;
      admissionNumber: string;
      uniqueId: string;
      class: { name: string } | null;
      section: { name: string } | null;
    };
    payments: typeof payments;
    totalDue: number;
    totalPaid: number;
    overdueCount: number;
    nextDueDate: Date | null;
  }>();

  // Initialize map with student info
  for (const gs of guardianProfile.guardianStudents) {
    studentMap.set(gs.studentId, {
      student: gs.student,
      payments: [],
      totalDue: 0,
      totalPaid: 0,
      overdueCount: 0,
      nextDueDate: null,
    });
  }

  for (const payment of payments) {
    const entry = studentMap.get(payment.studentId);
    if (!entry) continue;
    entry.payments.push(payment);

    const total = Number(payment.totalAmount);
    const paid = Number(payment.paidAmount);

    if (payment.status !== "PAID" && payment.status !== "WAIVED") {
      entry.totalDue += total - paid;
    }
    entry.totalPaid += paid;

    // Check overdue
    if (
      payment.status !== "PAID" &&
      payment.status !== "WAIVED" &&
      payment.dueDate < now
    ) {
      entry.overdueCount++;
    }

    // Next due date
    if (
      payment.status === "PENDING" &&
      payment.dueDate >= now &&
      (entry.nextDueDate === null || payment.dueDate < entry.nextDueDate)
    ) {
      entry.nextDueDate = payment.dueDate;
    }
  }

  const result = Array.from(studentMap.values()).map((entry) => ({
    student: entry.student,
    totalDue: entry.totalDue,
    totalPaid: entry.totalPaid,
    overdueCount: entry.overdueCount,
    nextDueDate: entry.nextDueDate?.toISOString() ?? null,
    payments: entry.payments.map((p) => ({
      id: p.id,
      receiptNumber: p.receiptNumber,
      feeType: p.feeStructure.feeType,
      feeName: p.feeStructure.name,
      amount: Number(p.amount),
      lateFine: p.lateFine ? Number(p.lateFine) : 0,
      discount: p.discount ? Number(p.discount) : 0,
      totalAmount: Number(p.totalAmount),
      paidAmount: Number(p.paidAmount),
      dueDate: p.dueDate.toISOString(),
      paymentDate: p.paymentDate?.toISOString() ?? null,
      paymentMethod: p.paymentMethod,
      transactionId: p.transactionId,
      status: p.status,
      remarks: p.remarks,
      academicYear: p.feeStructure.academicYear.name,
      isOverdue:
        p.status !== "PAID" && p.status !== "WAIVED" && p.dueDate < now,
    })),
  }));

  return NextResponse.json({ students: result });
}
