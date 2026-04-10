import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyWebhookSignature, TIER_MAX_STUDENTS } from "@/lib/razorpay";
import type { SubscriptionTier } from "@prisma/client";

const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET!;

// POST /api/v1/billing/webhook
// Called by Razorpay — no auth session, verified by webhook signature
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") ?? "";

    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    const isValid = verifyWebhookSignature({
      body: rawBody,
      signature,
      webhookSecret: WEBHOOK_SECRET,
    });

    if (!isValid) {
      console.error("[Webhook] Invalid signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event as string;
    const entity = payload.payload?.payment?.entity ?? payload.payload?.subscription?.entity;

    if (!entity) {
      return NextResponse.json({ status: "ignored", event });
    }

    const tenantId = entity.notes?.tenantId as string | undefined;
    const tier = entity.notes?.tier as SubscriptionTier | undefined;

    switch (event) {
      case "payment.captured": {
        if (!tenantId || !tier) {
          console.warn("[Webhook] payment.captured missing tenantId or tier in notes");
          break;
        }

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
              action: "WEBHOOK_PAYMENT_CAPTURED",
              tier,
              amount: (entity.amount ?? 0) / 100, // paise to INR
              notes: `Webhook: payment ${entity.id} captured. Event: ${event}`,
            },
          }),
        ]);
        break;
      }

      case "payment.failed": {
        if (!tenantId || !tier) {
          console.warn("[Webhook] payment.failed missing tenantId or tier in notes");
          break;
        }

        await prisma.$transaction([
          prisma.tenant.update({
            where: { id: tenantId },
            data: {
              subscriptionStatus: "PAST_DUE",
            },
          }),
          prisma.subscriptionLog.create({
            data: {
              tenantId,
              action: "WEBHOOK_PAYMENT_FAILED",
              tier,
              amount: (entity.amount ?? 0) / 100,
              notes: `Webhook: payment ${entity.id} failed. Reason: ${entity.error_description ?? "unknown"}`,
            },
          }),
        ]);
        break;
      }

      case "subscription.cancelled": {
        if (!tenantId || !tier) {
          console.warn("[Webhook] subscription.cancelled missing tenantId or tier in notes");
          break;
        }

        await prisma.$transaction([
          prisma.tenant.update({
            where: { id: tenantId },
            data: {
              subscriptionStatus: "CANCELLED",
            },
          }),
          prisma.subscriptionLog.create({
            data: {
              tenantId,
              action: "WEBHOOK_SUBSCRIPTION_CANCELLED",
              tier,
              amount: 0,
              notes: `Webhook: subscription cancelled. Event: ${event}`,
            },
          }),
        ]);
        break;
      }

      default:
        console.log(`[Webhook] Unhandled event: ${event}`);
    }

    return NextResponse.json({ status: "ok", event });
  } catch (error) {
    console.error("[Webhook] Error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
