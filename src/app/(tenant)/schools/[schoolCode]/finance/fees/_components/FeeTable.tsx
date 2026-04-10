"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { CheckCircle, Eye, Loader2 } from "lucide-react";

interface FeePaymentRow {
  id: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  paymentDate: string | null;
  student: { name: string; class: { name: string } | null };
  feeStructure: { name: string };
}

const STATUS_BADGE: Record<string, string> = {
  PAID: "bg-green-100 text-green-800",
  PENDING: "bg-amber-100 text-amber-800",
  OVERDUE: "bg-red-100 text-red-800",
  PARTIAL: "bg-blue-100 text-blue-800",
  WAIVED: "bg-gray-100 text-gray-800",
};

export default function FeeTable({ payments }: { payments: FeePaymentRow[] }) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  async function handleMarkPaid(paymentId: string) {
    setLoadingId(paymentId);
    try {
      const res = await fetch(`/api/v1/fees/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMode: "CASH" }),
      });
      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to mark as paid");
      }
    } catch {
      alert("Network error");
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50">
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student Name</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Class</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fee Type</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Amount</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Due Date</th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Status</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Paid Date</th>
            <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {payments.map((fp) => (
            <tr key={fp.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-foreground">{fp.student.name}</td>
              <td className="px-4 py-3 text-gray-600">{fp.student.class?.name ?? "—"}</td>
              <td className="px-4 py-3 text-gray-600">{fp.feeStructure.name}</td>
              <td className="px-4 py-3 text-right font-medium text-foreground">{formatCurrency(fp.totalAmount)}</td>
              <td className="px-4 py-3 text-gray-600">{formatDate(fp.dueDate)}</td>
              <td className="px-4 py-3 text-center">
                <span className={cn("inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold", STATUS_BADGE[fp.status] ?? STATUS_BADGE.PENDING)}>
                  {fp.status}
                </span>
              </td>
              <td className="px-4 py-3 text-gray-600">{fp.paymentDate ? formatDate(fp.paymentDate) : "—"}</td>
              <td className="px-4 py-3 text-center">
                <div className="flex items-center justify-center gap-1">
                  {fp.status !== "PAID" && fp.status !== "WAIVED" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-green-700 hover:text-green-800"
                      disabled={loadingId === fp.id}
                      onClick={() => handleMarkPaid(fp.id)}
                    >
                      {loadingId === fp.id ? (
                        <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                      ) : (
                        <CheckCircle className="h-3.5 w-3.5 mr-1" />
                      )}
                      Mark Paid
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" className="h-8 text-xs">
                    <Eye className="h-3.5 w-3.5 mr-1" />
                    View
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
