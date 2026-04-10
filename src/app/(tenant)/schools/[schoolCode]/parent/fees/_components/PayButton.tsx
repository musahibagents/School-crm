"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CreditCard, Loader2, CheckCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface PayButtonProps {
  feePaymentId: string;
  amount: number;
  studentName: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as any).Razorpay) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Razorpay SDK"));
    document.body.appendChild(script);
  });
}

export function PayButton({ feePaymentId, amount, studentName }: PayButtonProps) {
  const [loading, setLoading] = useState(false);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handlePay() {
    setLoading(true);
    setError(null);

    try {
      // Load Razorpay script
      await loadRazorpayScript();

      // Create order
      const res = await fetch("/api/v1/fees/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feePaymentId }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create payment order");
      }

      const { orderId, amount: amountPaise, currency, key } = await res.json();

      // Open Razorpay checkout
      const razorpay = new (window as any).Razorpay({
        key,
        amount: amountPaise,
        currency,
        order_id: orderId,
        name: "School Fee Payment",
        description: `Fee payment for ${studentName}`,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          // Verify payment
          try {
            const verifyRes = await fetch("/api/v1/fees/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...response,
                feePaymentId,
              }),
            });

            if (!verifyRes.ok) {
              const data = await verifyRes.json();
              throw new Error(data.error || "Payment verification failed");
            }

            setPaid(true);
            setLoading(false);
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Verification failed");
            setLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
          },
        },
        theme: {
          color: "#18181b",
        },
      });

      razorpay.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  if (paid) {
    return (
      <Button variant="ghost" size="sm" disabled className="text-green-600">
        <CheckCircle className="h-4 w-4 mr-1" />
        Paid
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <Button
        variant="default"
        size="sm"
        onClick={handlePay}
        disabled={loading}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 mr-1 animate-spin" />
        ) : (
          <CreditCard className="h-4 w-4 mr-1" />
        )}
        Pay {formatCurrency(amount)}
      </Button>
      {error && (
        <p className="text-xs text-red-500 max-w-[140px] text-center">{error}</p>
      )}
    </div>
  );
}
