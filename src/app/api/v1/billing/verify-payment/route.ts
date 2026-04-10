import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  verifyPaymentSignature,
  TIER_PRICING,
  TIER_MAX_STUDENTS,
  type SubscriptionTierKey,
} from "@/lib/razorpay";

// POST /api/v1/billing/verify-payment
// Auth: TENANT_ADMIN only
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature, tier }
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "TENANT_ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { tenantId } = session.user;
    if (!tenantId) {
      return NextResponse.json({ error: "No tenant found" }, { status: 400 });
    }

    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      tier,
    } = body as {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
      tier: SubscriptionTierKey;
    };

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !tier) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    if (!TIER_PRICING[tier]) {
      return NextResponse.json({ error: "Invalid tier" }, { status: 400 });
    }

    // Verify signature
    const isValid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Payment verification failed — invalid signature" },
        { status: 400 }
      );
    }

    // Update tenant subscription
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await prisma.$transaction([
      prisma.tenant.update({
        where: { id: tenantId },
        data: {
          subscriptionTier: tier,
          subscriptionStatus: "ACTIVE",
          subscriptionExpiresAt: expiresAt,
          maxStudents: TIER_MAX_STUDENTS[tier],
        },
      }),
      prisma.subscriptionLog.create({
        data: {
          tenantId,
          action: "PAYMENT_VERIFIED",
          tier,
          amount: TIER_PRICING[tier],
          performedBy: session.user.id!,
          notes: `Payment ${razorpay_payment_id} for order ${razorpay_order_id}. Plan: ${tier}. Expires: ${expiresAt.toISOString()}`,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Payment verified and subscription activated",
      tier,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    console.error("[Billing] Verify payment error:", error);
    return NextResponse.json(
      { error: "Payment verification failed" },
      { status: 500 }
    );
  }
}
