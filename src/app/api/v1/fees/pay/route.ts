import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createRazorpayOrder } from "@/lib/razorpay";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "PARENT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { feePaymentId } = await req.json();
  if (!feePaymentId || typeof feePaymentId !== "string") {
    return NextResponse.json({ error: "feePaymentId is required" }, { status: 400 });
  }

  const tenantId = session.user.tenantId!;
  const userId = session.user.id!;

  // Verify fee belongs to parent's child
  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId },
    include: {
      guardianStudents: {
        where: { student: { isActive: true, tenantId } },
        select: { studentId: true },
      },
    },
  });

  if (!guardianProfile) {
    return NextResponse.json({ error: "Guardian profile not found" }, { status: 404 });
  }

  const childIds = guardianProfile.guardianStudents.map((gs) => gs.studentId);

  const feePayment = await prisma.feePayment.findFirst({
    where: {
      id: feePaymentId,
      tenantId,
      studentId: { in: childIds },
    },
  });

  if (!feePayment) {
    return NextResponse.json({ error: "Fee payment not found" }, { status: 404 });
  }

  if (feePayment.status === "PAID" || feePayment.status === "WAIVED") {
    return NextResponse.json({ error: "This fee has already been paid or waived" }, { status: 400 });
  }

  const amount = Number(feePayment.totalAmount) - Number(feePayment.paidAmount);
  if (amount <= 0) {
    return NextResponse.json({ error: "No outstanding amount" }, { status: 400 });
  }

  // Create Razorpay order
  const order = await createRazorpayOrder({
    amountINR: amount,
    receipt: feePayment.receiptNumber,
    notes: {
      feePaymentId: feePayment.id,
      tenantId,
      studentId: feePayment.studentId,
    },
  });

  // Save order ID on the fee payment
  await prisma.feePayment.update({
    where: { id: feePaymentId },
    data: { razorpayOrderId: order.id },
  });

  return NextResponse.json({
    orderId: order.id,
    amount: order.amount, // in paise
    currency: "INR",
    key: process.env.RAZORPAY_KEY_ID,
  });
}
