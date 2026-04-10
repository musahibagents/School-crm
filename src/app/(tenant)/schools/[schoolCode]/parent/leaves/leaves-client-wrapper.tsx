"use client";

import { useRouter } from "next/navigation";
import ParentLeaveForm from "@/components/leaves/leave-form-parent";
import { useState } from "react";

interface Child {
  id: string;
  name: string;
  className: string;
}

interface LeavesClientWrapperProps {
  children: Child[];
}

export function LeavesClientWrapper({ children }: LeavesClientWrapperProps) {
  const router = useRouter();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (data: {
    formData: {
      studentId: string;
      leaveType: string;
      fromDate: string;
      toDate: string;
      reason: string;
    };
    photoDataUrl: string;
    signatureDataUrl: string;
  }) => {
    const res = await fetch("/api/v1/leaves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: data.formData.studentId,
        leaveType: data.formData.leaveType,
        fromDate: data.formData.fromDate,
        toDate: data.formData.toDate,
        reason: data.formData.reason,
        photoDataUrl: data.photoDataUrl,
        signatureDataUrl: data.signatureDataUrl,
      }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error ?? "Failed to submit leave application");
    }

    const result = await res.json();
    const childName =
      children.find((c) => c.id === data.formData.studentId)?.name ?? "your child";
    setSuccessMessage(
      `Leave application for ${childName} submitted successfully. Reference: ${result.leave?.id?.slice(-8).toUpperCase() ?? "N/A"}`
    );

    // Refresh the page after a short delay to show updated history
    setTimeout(() => {
      router.refresh();
    }, 2000);
  };

  if (successMessage) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-xl p-5 text-center">
        <p className="text-green-800 font-medium text-sm">{successMessage}</p>
        <p className="text-green-600 text-xs mt-1">
          The school will review and approve your application.
        </p>
        <button
          onClick={() => setSuccessMessage(null)}
          className="mt-3 text-xs text-green-700 underline"
        >
          Submit another application
        </button>
      </div>
    );
  }

  return <ParentLeaveForm children={children} onSubmit={handleSubmit} />;
}
