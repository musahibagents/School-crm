import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

// PATCH /api/v1/fees/[paymentId] — Mark a fee payment as paid
export async function PATCH(
  req: NextRequest,
  { params }: { params: { paymentId: string } }
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!can(session.user.role, "finance:collect_fees")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantId = session.user.tenantId;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  const { paymentId } = params;

  const body = await req.json().catch(() => ({}));
  const paymentMode = body.paymentMode ?? "CASH";
  const transactionId = body.transactionId ?? null;

  const payment = await prisma.feePayment.findFirst({
    where: { id: paymentId, tenantId },
  });

  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  if (payment.status === "PAID") {
    return NextResponse.json({ error: "Already paid" }, { status: 400 });
  }

  const updated = await prisma.feePayment.update({
    where: { id: paymentId },
    data: {
      status: "PAID",
      paidAmount: payment.totalAmount,
      paymentDate: new Date(),
      paymentMethod: paymentMode,
      transactionId,
    },
  });

  return NextResponse.json(updated);
}
