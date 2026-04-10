"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LogIn, LogOut, Loader2 } from "lucide-react";

interface Props {
  hasCheckedIn: boolean;
  hasCheckedOut: boolean;
}

export default function SelfAttendanceActions({ hasCheckedIn, hasCheckedOut }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAction(action: "check-in" | "check-out") {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/staff-attendance/self", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "PRESENT",
          action,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to record attendance");
        return;
      }

      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-3">
        <Button
          size="lg"
          onClick={() => handleAction("check-in")}
          disabled={hasCheckedIn || loading}
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <LogIn className="h-4 w-4 mr-2" />}
          Check In
        </Button>
        <Button
          size="lg"
          onClick={() => handleAction("check-out")}
          disabled={!hasCheckedIn || hasCheckedOut || loading}
          className="bg-blue-600 hover:bg-blue-700 text-white"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <LogOut className="h-4 w-4 mr-2" />}
          Check Out
        </Button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
