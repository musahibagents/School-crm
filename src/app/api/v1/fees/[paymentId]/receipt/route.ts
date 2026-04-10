import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { FeeReceiptDocument } from "@/components/pdf/fee-receipt";
import { format } from "date-fns";

interface RouteParams {
  params: { paymentId: string };
}

// GET /api/v1/fees/[paymentId]/receipt
// Auth: PARENT (verify their child owns this payment) or TENANT_ADMIN
// Returns: application/pdf
export async function GET(_req: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, tenantId, id: userId } = session.user;
  const { paymentId } = params;

  if (!["PARENT", "TENANT_ADMIN", "SUPER_ADMIN"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Fetch the payment with all related data
  const payment = await prisma.feePayment.findUnique({
    where: { id: paymentId },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          admissionNumber: true,
          tenantId: true,
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
      },
      feeStructure: {
        select: {
          feeType: true,
          name: true,
          academicYear: { select: { name: true } },
        },
      },
    },
  });

  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  // Tenant isolation
  if (role !== "SUPER_ADMIN" && payment.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // CRITICAL: For PARENT — verify their child owns this payment
  if (role === "PARENT") {
    const link = await prisma.guardianStudent.findFirst({
      where: {
        guardian: { userId: userId! },
        studentId: payment.studentId,
      },
    });
    if (!link) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Payment must be PAID to download receipt
  if (payment.status !== "PAID") {
    return NextResponse.json(
      { error: "Receipt is only available for completed payments" },
      { status: 400 }
    );
  }

  // Fetch school info for receipt header
  const tenant = await prisma.tenant.findUnique({
    where: { id: payment.student.tenantId },
    select: {
      name: true,
      address: true,
      city: true,
      state: true,
      pincode: true,
      phone: true,
      email: true,
    },
  });

  const schoolAddress = [
    tenant?.address,
    tenant?.city,
    tenant?.state,
    tenant?.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  const className = [
    payment.student.class?.name,
    payment.student.section?.name,
  ]
    .filter(Boolean)
    .join(" - ");

  const paidDate = payment.paymentDate
    ? format(new Date(payment.paymentDate), "dd MMM yyyy")
    : format(new Date(payment.updatedAt), "dd MMM yyyy");

  // Build PDF using @react-pdf/renderer (server-side)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfElement = createElement(FeeReceiptDocument, {
    schoolName: tenant?.name ?? "School",
    schoolAddress: schoolAddress || undefined,
    schoolPhone: tenant?.phone ?? undefined,
    schoolEmail: tenant?.email ?? undefined,
    studentName: payment.student.name,
    admissionNumber: payment.student.admissionNumber,
    className: className || "N/A",
    receiptNumber: payment.receiptNumber,
    feeType: payment.feeStructure.feeType,
    amount: Number(payment.amount),
    lateFine: payment.lateFine ? Number(payment.lateFine) : 0,
    discount: payment.discount ? Number(payment.discount) : 0,
    totalAmount: Number(payment.totalAmount),
    paidDate,
    paymentMode: payment.paymentMethod ?? "N/A",
    transactionId: payment.transactionId ?? undefined,
    academicYear: payment.feeStructure.academicYear.name,
  });
  const pdfBuffer = await renderToBuffer(pdfElement as any);

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="receipt-${payment.receiptNumber}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
