import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-helpers";
import {
  generateCSV,
  generateExcel,
  exportResponse,
  formatDate,
  toNumber,
  type ExportColumn,
} from "@/lib/export";
import type { PaymentStatus } from "@prisma/client";

const columns: ExportColumn[] = [
  { key: "studentName", header: "Student Name" },
  { key: "admissionNo", header: "Admission No" },
  { key: "feeType", header: "Fee Type" },
  { key: "amount", header: "Amount" },
  { key: "dueDate", header: "Due Date" },
  { key: "status", header: "Status" },
  { key: "paidDate", header: "Paid Date" },
  { key: "receiptNo", header: "Receipt No" },
];

export async function GET(req: NextRequest) {
  try {
    const session = await requireRole(["TENANT_ADMIN", "SUPPORT_STAFF"]);
    const tenantId = session.user.tenantId;
    if (!tenantId) {
      return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") ?? "csv") as "csv" | "xlsx";
    const status = searchParams.get("status") as PaymentStatus | null;

    const payments = await prisma.feePayment.findMany({
      where: {
        tenantId,
        ...(status ? { status } : {}),
      },
      include: {
        student: {
          select: { name: true, admissionNumber: true },
        },
        feeStructure: {
          select: { feeType: true },
        },
      },
      orderBy: { dueDate: "desc" },
    });

    const data = payments.map((p) => ({
      studentName: p.student.name,
      admissionNo: p.student.admissionNumber,
      feeType: p.feeStructure.feeType,
      amount: toNumber(p.totalAmount),
      dueDate: formatDate(p.dueDate),
      status: p.status,
      paidDate: formatDate(p.paymentDate),
      receiptNo: p.receiptNumber,
    }));

    if (format === "xlsx") {
      const buffer = generateExcel(data, columns, "Fees");
      return exportResponse(buffer, "fees-export", "xlsx");
    }

    const csv = generateCSV(data, columns);
    return exportResponse(csv, "fees-export", "csv");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
