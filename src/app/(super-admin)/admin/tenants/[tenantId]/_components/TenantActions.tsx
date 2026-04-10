"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface TenantActionsProps {
  tenantId: string;
  currentTier: string;
  currentStatus: string;
  currentName: string;
}

export default function TenantActions({
  tenantId,
  currentTier,
  currentStatus,
  currentName,
}: TenantActionsProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function callEndpoint(url: string, method = "POST", payload?: Record<string, unknown>) {
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: payload ? JSON.stringify(payload) : undefined,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Action failed");
        return false;
      }
      setSuccess("Done.");
      router.refresh();
      return true;
    } catch {
      setError("Network error. Please try again.");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  const isSuspended = currentStatus === "SUSPENDED";
  const isCancelled = currentStatus === "CANCELLED";

  return (
    <div className="space-y-4">
      {/* Quick link to edit */}
      <section className="bg-white border rounded-xl p-6">
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
          Quick Actions
        </h2>
        <div className="space-y-2">
          <Link
            href={`/admin/tenants/${tenantId}/edit`}
            className="block w-full text-center px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Edit School Details
          </Link>
        </div>
        <div className="mt-3 text-xs text-gray-400 space-y-0.5">
          <p>Current tier: <span className="font-semibold text-gray-600">{currentTier}</span></p>
          <p>Current status: <span className="font-semibold text-gray-600">{currentStatus}</span></p>
          <p>Name: <span className="font-semibold text-gray-600">{currentName}</span></p>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="bg-white border border-red-200 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-red-600 uppercase tracking-wide mb-4">
          Danger Zone
        </h2>
        <div className="space-y-3">
          {!isSuspended && !isCancelled && (
            <DangerButton
              label="Suspend School"
              description="Blocks all staff and parent logins immediately."
              disabled={isSaving}
              confirmText={`Are you sure you want to suspend "${currentName}"? All users will lose access immediately.`}
              onClick={() =>
                callEndpoint(`/api/v1/admin/tenants/${tenantId}/suspend`)
              }
            />
          )}
          {isSuspended && (
            <button
              onClick={() =>
                callEndpoint(`/api/v1/admin/tenants/${tenantId}/reactivate`)
              }
              disabled={isSaving}
              className="w-full px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Reactivate School
            </button>
          )}
          {!isCancelled && (
            <DangerButton
              label="Cancel Subscription"
              description="Permanently cancels the subscription. Cannot be reversed without creating a new account."
              disabled={isSaving}
              confirmText={`Are you absolutely sure you want to CANCEL the subscription for "${currentName}"? This is a destructive action.`}
              onClick={() =>
                callEndpoint(`/api/v1/admin/tenants/${tenantId}`, "PATCH", {
                  subscriptionStatus: "CANCELLED",
                  isActive: false,
                })
              }
              destructive
            />
          )}
          {!isSuspended && !isCancelled && currentStatus !== "ACTIVE" && (
            <button
              onClick={() =>
                callEndpoint(`/api/v1/admin/tenants/${tenantId}`, "PATCH", {
                  subscriptionStatus: "ACTIVE",
                  isActive: true,
                })
              }
              disabled={isSaving}
              className="w-full px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Activate School
            </button>
          )}
        </div>
      </section>

      {/* Feedback */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-700">
          {success}
        </div>
      )}
    </div>
  );
}

function DangerButton({
  label,
  description,
  confirmText,
  onClick,
  disabled,
  destructive = false,
}: {
  label: string;
  description: string;
  confirmText: string;
  onClick: () => void;
  disabled: boolean;
  destructive?: boolean;
}) {
  return (
    <div className={`border rounded-lg p-3 ${destructive ? "border-red-200 bg-red-50" : "border-orange-200 bg-orange-50"}`}>
      <p className={`text-xs font-medium mb-0.5 ${destructive ? "text-red-700" : "text-orange-700"}`}>
        {label}
      </p>
      <p className="text-xs text-gray-500 mb-2">{description}</p>
      <button
        onClick={() => {
          if (window.confirm(confirmText)) onClick();
        }}
        disabled={disabled}
        className={`w-full px-3 py-1.5 text-xs font-medium rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
          destructive
            ? "bg-red-600 text-white hover:bg-red-700"
            : "bg-orange-600 text-white hover:bg-orange-700"
        }`}
      >
        {label}
      </button>
    </div>
  );
}
