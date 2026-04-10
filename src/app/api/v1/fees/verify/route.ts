import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyPaymentSignature } from "@/lib/razorpay";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "PARENT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    feePaymentId,
  } = await req.json();

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !feePaymentId) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const tenantId = session.user.tenantId!;
  const userId = session.user.id!;

  // Verify the fee belongs to parent's child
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
      razorpayOrderId: razorpay_order_id,
    },
  });

  if (!feePayment) {
    return NextResponse.json({ error: "Fee payment not found" }, { status: 404 });
  }

  // Verify signature
  const isValid = verifyPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (!isValid) {
    return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
  }

  // Update fee payment as paid
  await prisma.feePayment.update({
    where: { id: feePaymentId },
    data: {
      status: "PAID",
      paidAmount: feePayment.totalAmount,
      paymentDate: new Date(),
      paymentMethod: "NET_BANKING",
      razorpayPaymentId: razorpay_payment_id,
      onlinePayment: true,
    },
  });

  return NextResponse.json({ success: true, message: "Payment verified and recorded" });
}
