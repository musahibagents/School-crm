"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ReportActionsProps {
  reportId: string;
  isShared: boolean;
  schoolCode: string;
}

export default function ReportActions({
  reportId,
  isShared,
  schoolCode,
}: ReportActionsProps) {
  const router = useRouter();
  const [sharing, setSharing] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const handleShare = async () => {
    if (!confirm("Share this report with the student's parent(s)? They will receive a notification.")) {
      return;
    }
    setSharing(true);
    try {
      const res = await fetch(`/api/v1/performance-reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "share" }),
      });
      if (res.ok) {
        router.refresh();
      } else {
        alert("Failed to share report. Please try again.");
      }
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setSharing(false);
    }
  };

  const handleRegenerate = async () => {
    if (!confirm("Regenerate this report? The existing content will be replaced with a new AI-generated report.")) {
      return;
    }
    setRegenerating(true);
    try {
      const res = await fetch(`/api/v1/performance-reports/${reportId}/regenerate`, {
        method: "POST",
      });
      if (res.ok) {
        router.refresh();
      } else {
        alert("Failed to regenerate report. Please try again.");
      }
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setRegenerating(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="bg-white rounded-xl border p-4">
      <div className="flex flex-wrap gap-3">
        {!isShared && (
          <button
            onClick={handleShare}
            disabled={sharing}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
              />
            </svg>
            {sharing ? "Sharing..." : "Share with Parent"}
          </button>
        )}

        <button
          onClick={handleRegenerate}
          disabled={regenerating}
          className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 text-orange-700 text-sm font-medium rounded-lg hover:bg-orange-100 disabled:opacity-50 transition-colors border border-orange-200"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          {regenerating ? "Regenerating..." : "Regenerate"}
        </button>

        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200 transition-colors border border-gray-200"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
            />
          </svg>
          Print Report
        </button>
      </div>
    </div>
  );
}
