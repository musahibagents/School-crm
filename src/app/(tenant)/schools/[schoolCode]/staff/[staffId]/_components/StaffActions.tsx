"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface StaffActionsProps {
  staffId: string;
  isActive: boolean;
  staffName: string;
  schoolCode: string;
}

export default function StaffActions({
  staffId,
  isActive,
  staffName,
  schoolCode,
}: StaffActionsProps) {
  const router = useRouter();
  const [showDeactivateDialog, setShowDeactivateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDeactivateToggle() {
    setLoading(true);
    setError("");

    try {
      const action = isActive ? "deactivate" : "reactivate";
      const res = await fetch(`/api/v1/staff/${staffId}/deactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (res.ok) {
        setShowDeactivateDialog(false);
        router.refresh();
      } else {
        const d = await res.json();
        setError(d.error ?? "Failed to update status");
      }
    } catch {
      setError("Network error — please try again");
    }

    setLoading(false);
  }

  async function handleDelete() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/v1/staff/${staffId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        router.push(`/schools/${schoolCode}/staff`);
      } else {
        const d = await res.json();
        setError(d.error ?? "Failed to delete staff member");
        setShowDeleteDialog(false);
      }
    } catch {
      setError("Network error — please try again");
    }

    setLoading(false);
  }

  return (
    <>
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 mb-4">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {/* Deactivate / Reactivate Button */}
        <button
          onClick={() => setShowDeactivateDialog(true)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            isActive
              ? "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
              : "bg-green-50 text-green-700 border border-green-200 hover:bg-green-100"
          }`}
        >
          {isActive ? "Deactivate" : "Reactivate"}
        </button>

        {/* Delete Button */}
        <button
          onClick={() => setShowDeleteDialog(true)}
          className="bg-red-50 text-red-700 border border-red-200 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors"
        >
          Delete
        </button>
      </div>

      {/* Deactivate/Reactivate Confirmation Dialog */}
      {showDeactivateDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-foreground mb-2">
              {isActive ? "Deactivate Staff Member" : "Reactivate Staff Member"}
            </h3>
            <p className="text-sm text-gray-600 mb-1">
              {isActive ? (
                <>
                  Are you sure you want to deactivate{" "}
                  <strong>{staffName}</strong>? This will:
                </>
              ) : (
                <>
                  Are you sure you want to reactivate{" "}
                  <strong>{staffName}</strong>? This will:
                </>
              )}
            </p>
            <ul className="text-sm text-gray-600 list-disc ml-5 mb-4 space-y-1">
              {isActive ? (
                <>
                  <li>Set the user account as inactive (cannot log in)</li>
                  <li>Record today as the relieving date</li>
                  <li>
                    Existing records (attendance, marks, timetable) will be
                    preserved
                  </li>
                </>
              ) : (
                <>
                  <li>Restore login access for this staff member</li>
                  <li>Clear the relieving date</li>
                </>
              )}
            </ul>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeactivateDialog(false)}
                disabled={loading}
                className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeactivateToggle}
                disabled={loading}
                className={`px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50 ${
                  isActive
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-green-600 hover:bg-green-700"
                }`}
              >
                {loading
                  ? "Processing..."
                  : isActive
                  ? "Yes, Deactivate"
                  : "Yes, Reactivate"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {showDeleteDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-red-700 mb-2">
              Delete Staff Member
            </h3>
            <p className="text-sm text-gray-600 mb-1">
              Are you sure you want to permanently delete{" "}
              <strong>{staffName}</strong>?
            </p>
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
              <p className="text-xs text-red-700 font-medium mb-1">
                This action cannot be undone.
              </p>
              <p className="text-xs text-red-600">
                The staff member&apos;s user account and profile will be
                permanently removed. This will only succeed if they have no
                mark entries, timetable assignments, or attendance records. If
                they do, consider deactivating instead.
              </p>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteDialog(false)}
                disabled={loading}
                className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={loading}
                className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {loading ? "Deleting..." : "Yes, Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
