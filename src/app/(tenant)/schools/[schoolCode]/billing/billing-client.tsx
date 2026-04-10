"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// ─── TYPES ──────────────────────────────────────────────────────────────────────

type Tier = "BASIC" | "STANDARD" | "PREMIUM" | "ENTERPRISE";

interface SubscriptionLogEntry {
  id: string;
  action: string;
  tier: string;
  amount: number;
  notes: string | null;
  createdAt: string;
}

interface BillingClientProps {
  currentTier: Tier;
  currentStatus: string;
  schoolCode: string;
  tenantName: string;
  subscriptionLogs: SubscriptionLogEntry[];
}

// ─── PLAN DATA ──────────────────────────────────────────────────────────────────

const PLANS: {
  tier: Tier;
  price: number;
  students: string;
  features: string[];
}[] = [
  {
    tier: "BASIC",
    price: 5000,
    students: "Up to 500 students",
    features: [
      "Student & staff management",
      "Attendance tracking",
      "Fee management",
      "Basic reports",
    ],
  },
  {
    tier: "STANDARD",
    price: 10000,
    students: "Up to 1,000 students",
    features: [
      "Everything in Basic",
      "AI question papers",
      "Online classes",
      "SMS notifications",
      "Multi-branch support",
    ],
  },
  {
    tier: "PREMIUM",
    price: 20000,
    students: "Up to 2,000 students",
    features: [
      "Everything in Standard",
      "AI timetable generation",
      "AI performance reports",
      "Advanced analytics",
      "Alumni portal",
    ],
  },
  {
    tier: "ENTERPRISE",
    price: 50000,
    students: "Unlimited students",
    features: [
      "Everything in Premium",
      "Priority support",
      "Custom integrations",
      "Dedicated account manager",
      "SLA guarantee",
    ],
  },
];

// ─── RAZORPAY TYPES ─────────────────────────────────────────────────────────────

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  prefill?: { name?: string; email?: string };
  theme?: { color?: string };
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open: () => void;
  close: () => void;
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

// ─── COMPONENT ──────────────────────────────────────────────────────────────────

export function BillingClient({
  currentTier,
  currentStatus,
  schoolCode,
  tenantName,
  subscriptionLogs,
}: BillingClientProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<Tier | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  // Load Razorpay checkout script
  useEffect(() => {
    if (typeof window !== "undefined" && window.Razorpay) {
      setScriptLoaded(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setScriptLoaded(true);
    script.onerror = () => setError("Failed to load payment gateway");
    document.body.appendChild(script);

    return () => {
      // Don't remove the script on unmount — it's cached globally
    };
  }, []);

  const handleSubscribe = useCallback(
    async (tier: Tier) => {
      if (!scriptLoaded) {
        setError("Payment gateway is still loading. Please wait.");
        return;
      }

      setLoading(tier);
      setError(null);

      try {
        // 1. Create order
        const orderRes = await fetch("/api/v1/billing/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tier }),
        });

        if (!orderRes.ok) {
          const err = await orderRes.json();
          throw new Error(err.error || "Failed to create order");
        }

        const orderData = await orderRes.json();

        // 2. Open Razorpay checkout
        const options: RazorpayOptions = {
          key: orderData.key,
          amount: orderData.amount,
          currency: orderData.currency,
          name: tenantName,
          description: `${tier} Plan — Monthly Subscription`,
          order_id: orderData.orderId,
          handler: async (response: RazorpayResponse) => {
            // 3. Verify payment
            try {
              const verifyRes = await fetch("/api/v1/billing/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  tier,
                }),
              });

              if (!verifyRes.ok) {
                const err = await verifyRes.json();
                throw new Error(err.error || "Payment verification failed");
              }

              // Success — refresh page to show updated plan
              router.refresh();
            } catch (verifyErr) {
              setError(
                verifyErr instanceof Error
                  ? verifyErr.message
                  : "Payment verification failed"
              );
            } finally {
              setLoading(null);
            }
          },
          theme: { color: "#2563eb" }, // blue-600
          modal: {
            ondismiss: () => {
              setLoading(null);
            },
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Something went wrong"
        );
        setLoading(null);
      }
    },
    [scriptLoaded, tenantName, router]
  );

  const tierOrder: Tier[] = ["BASIC", "STANDARD", "PREMIUM", "ENTERPRISE"];
  const currentTierIndex = tierOrder.indexOf(currentTier);

  return (
    <div className="space-y-8">
      {/* Error banner */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Pricing cards */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Choose a Plan
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => {
            const isCurrentPlan = plan.tier === currentTier;
            const planIndex = tierOrder.indexOf(plan.tier);
            const isDowngrade = planIndex < currentTierIndex;
            const isUpgrade = planIndex > currentTierIndex;

            return (
              <div
                key={plan.tier}
                className={`relative rounded-xl border-2 bg-white p-6 shadow-sm transition-shadow hover:shadow-md ${
                  isCurrentPlan
                    ? "border-blue-600 ring-2 ring-blue-100"
                    : "border-gray-200"
                }`}
              >
                {isCurrentPlan && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-blue-600 px-3 py-0.5 text-xs font-medium text-white">
                    Current Plan
                  </span>
                )}

                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-foreground">
                    {plan.tier}
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">{plan.students}</p>
                </div>

                <div className="mb-6">
                  <span className="text-3xl font-bold text-foreground">
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                      maximumFractionDigits: 0,
                    }).format(plan.price)}
                  </span>
                  <span className="text-sm text-gray-500">/month</span>
                </div>

                <ul className="mb-6 space-y-2">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2 text-sm text-gray-600"
                    >
                      <svg
                        className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-600"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>

                {isCurrentPlan ? (
                  <button
                    disabled
                    className="w-full rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-500 cursor-not-allowed"
                  >
                    Current Plan
                  </button>
                ) : (
                  <button
                    onClick={() => handleSubscribe(plan.tier)}
                    disabled={loading !== null || isDowngrade}
                    className={`w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                      isDowngrade
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : loading === plan.tier
                        ? "bg-blue-400 text-white cursor-wait"
                        : "bg-blue-600 text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                    }`}
                  >
                    {loading === plan.tier
                      ? "Processing..."
                      : isDowngrade
                      ? "Contact Support"
                      : isUpgrade
                      ? "Upgrade"
                      : "Subscribe"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment history */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Payment History
        </h2>
        {subscriptionLogs.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
            <p className="text-sm text-gray-500">No billing history yet</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Action
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Plan
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {subscriptionLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                      {new Date(log.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-900">
                      {formatAction(log.action)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                      {log.tier}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium text-foreground">
                      {log.amount > 0
                        ? new Intl.NumberFormat("en-IN", {
                            style: "currency",
                            currency: "INR",
                            maximumFractionDigits: 0,
                          }).format(log.amount)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── HELPERS ────────────────────────────────────────────────────────────────────

function formatAction(action: string): string {
  const map: Record<string, string> = {
    PAYMENT_VERIFIED: "Payment Verified",
    WEBHOOK_PAYMENT_CAPTURED: "Payment Captured",
    WEBHOOK_PAYMENT_FAILED: "Payment Failed",
    WEBHOOK_SUBSCRIPTION_CANCELLED: "Subscription Cancelled",
  };
  return map[action] ?? action.replace(/_/g, " ");
}
