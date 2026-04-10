import crypto from "crypto";

// ─── RAZORPAY CONFIG ────────────────────────────────────────────────────────────

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID!;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET!;
const RAZORPAY_BASE_URL = "https://api.razorpay.com/v1";

// ─── TIER PRICING (monthly, INR) ────────────────────────────────────────────────

export const TIER_PRICING = {
  BASIC: 5000,
  STANDARD: 10000,
  PREMIUM: 20000,
  ENTERPRISE: 50000,
} as const;

export const TIER_MAX_STUDENTS = {
  BASIC: 500,
  STANDARD: 1000,
  PREMIUM: 2000,
  ENTERPRISE: 999999, // unlimited
} as const;

export const TIER_FEATURES: Record<
  keyof typeof TIER_PRICING,
  { students: string; features: string[] }
> = {
  BASIC: {
    students: "Up to 500 students",
    features: [
      "Student & staff management",
      "Attendance tracking",
      "Fee management",
      "Basic reports",
    ],
  },
  STANDARD: {
    students: "Up to 1,000 students",
    features: [
      "Everything in Basic",
      "AI question papers",
      "Online classes",
      "SMS notifications",
      "Multi-branch support",
    ],
  },
  PREMIUM: {
    students: "Up to 2,000 students",
    features: [
      "Everything in Standard",
      "AI timetable generation",
      "AI performance reports",
      "Advanced analytics",
      "Alumni portal",
    ],
  },
  ENTERPRISE: {
    students: "Unlimited students",
    features: [
      "Everything in Premium",
      "Priority support",
      "Custom integrations",
      "Dedicated account manager",
      "SLA guarantee",
    ],
  },
};

export type SubscriptionTierKey = keyof typeof TIER_PRICING;

// ─── HELPERS ────────────────────────────────────────────────────────────────────

function razorpayHeaders(): HeadersInit {
  const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
  return {
    Authorization: `Basic ${auth}`,
    "Content-Type": "application/json",
  };
}

/**
 * Create a Razorpay order for a subscription payment.
 * Amount is in INR; Razorpay expects paise (×100).
 */
export async function createRazorpayOrder(params: {
  amountINR: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}) {
  const res = await fetch(`${RAZORPAY_BASE_URL}/orders`, {
    method: "POST",
    headers: razorpayHeaders(),
    body: JSON.stringify({
      amount: params.amountINR * 100, // convert to paise
      currency: params.currency ?? "INR",
      receipt: params.receipt,
      notes: params.notes ?? {},
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`Razorpay order creation failed: ${JSON.stringify(err)}`);
  }

  return res.json() as Promise<{
    id: string;
    amount: number;
    currency: string;
    receipt: string;
    status: string;
  }>;
}

/**
 * Verify payment signature returned by Razorpay checkout.
 * HMAC SHA256 of `order_id|payment_id` with key secret.
 */
export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const body = `${params.orderId}|${params.paymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(body)
    .digest("hex");

  return expectedSignature === params.signature;
}

/**
 * Verify webhook signature from Razorpay.
 * HMAC SHA256 of the raw body with webhook secret.
 */
export function verifyWebhookSignature(params: {
  body: string;
  signature: string;
  webhookSecret: string;
}): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", params.webhookSecret)
    .update(params.body)
    .digest("hex");

  return expectedSignature === params.signature;
}
