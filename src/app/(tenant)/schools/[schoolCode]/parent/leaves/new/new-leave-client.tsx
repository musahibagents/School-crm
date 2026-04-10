"use client";

import { useRouter } from "next/navigation";
import ParentLeaveForm from "@/components/leaves/leave-form-parent";

interface Child {
  id: string;
  name: string;
  className: string;
}

export default function NewLeaveClient({
  children,
  schoolCode,
}: {
  children: Child[];
  schoolCode: string;
}) {
  const router = useRouter();

  async function handleSubmit({
    formData,
    photoDataUrl,
    signatureDataUrl,
  }: {
    formData: {
      studentId: string;
      leaveType: string;
      fromDate: string;
      toDate: string;
      reason: string;
    };
    photoDataUrl: string;
    signatureDataUrl: string;
  }) {
    const res = await fetch("/api/v1/leaves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: formData.studentId,
        leaveType: formData.leaveType,
        fromDate: formData.fromDate,
        toDate: formData.toDate,
        reason: formData.reason,
        photoBase64: photoDataUrl,
        signatureBase64: signatureDataUrl,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error ?? "Failed to submit leave application");
    }

    router.push(`/schools/${schoolCode}/parent/leaves`);
    router.refresh();
  }

  return <ParentLeaveForm children={children} onSubmit={handleSubmit} />;
}
