import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createRazorpayOrder,
  TIER_PRICING,
  type SubscriptionTierKey,
} from "@/lib/razorpay";

// POST /api/v1/billing/create-order
// Auth: TENANT_ADMIN only
// Body: { tier: "BASIC" | "STANDARD" | "PREMIUM" | "ENTERPRISE" }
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
    const tier = body.tier as SubscriptionTierKey;

    if (!tier || !TIER_PRICING[tier]) {
      return NextResponse.json(
        { error: "Invalid tier. Must be BASIC, STANDARD, PREMIUM, or ENTERPRISE" },
        { status: 400 }
      );
    }

    const amountINR = TIER_PRICING[tier];

    // Fetch tenant for receipt reference
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, schoolCode: true, name: true },
    });

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const receipt = `sub_${tenant.schoolCode}_${tier}_${Date.now()}`;

    const order = await createRazorpayOrder({
      amountINR,
      receipt,
      notes: {
        tenantId: tenant.id,
        schoolCode: tenant.schoolCode,
        tier,
        userId: session.user.id!,
      },
    });

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount, // in paise
      currency: order.currency,
      key: process.env.RAZORPAY_KEY_ID,
      tier,
      tenantName: tenant.name,
    });
  } catch (error) {
    console.error("[Billing] Create order error:", error);
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 }
    );
  }
}
