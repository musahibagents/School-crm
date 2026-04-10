"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { isAfter } from "date-fns";
import {
  CalendarDays,
  Clock,
  Send,
  X,
  FileText,
  Loader2,
  CheckCircle2,
  AlertCircle,
  CalendarRange,
  Stethoscope,
  Link as LinkIcon,
} from "lucide-react";

type LeaveType = "MEDICAL" | "CASUAL" | "PRIVILEGE" | "MATERNITY" | "PATERNITY" | "BEREAVEMENT" | "UNPAID";
type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

interface LeaveRecord {
  id: string;
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  approvalRemarks: string | null;
  approvedBy: string | null;
  applicantName: string;
  createdAt: string;
}

interface Props {
  tenantId: string;
  schoolCode: string;
  isAdmin: boolean;
  leaves: LeaveRecord[];
}

const leaveTypeLabels: Record<LeaveType, string> = {
  MEDICAL: "Medical",
  CASUAL: "Casual",
  PRIVILEGE: "Privilege",
  MATERNITY: "Maternity",
  PATERNITY: "Paternity",
  BEREAVEMENT: "Bereavement",
  UNPAID: "Unpaid",
};

const statusConfig: Record<LeaveStatus, { label: string; className: string }> = {
  PENDING: { label: "Pending", className: "bg-yellow-50 text-yellow-700 border border-yellow-200" },
  APPROVED: { label: "Approved", className: "bg-green-50 text-green-700 border border-green-200" },
  REJECTED: { label: "Rejected", className: "bg-red-50 text-red-700 border border-red-200" },
  CANCELLED: { label: "Cancelled", className: "bg-gray-50 text-muted-foreground border border-border" },
};

export default function LeavesClient({ tenantId, schoolCode, isAdmin, leaves: initialLeaves }: Props) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"apply" | "history">("apply");
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<{ success?: boolean; error?: string } | null>(null);

  // Form state
  const [form, setForm] = useState({
    leaveType: "CASUAL" as LeaveType,
    fromDate: "",
    toDate: "",
    reason: "",
    medicalCertUrl: "",
  });

  function updateForm(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!form.fromDate || !form.toDate || !form.reason.trim()) {
      setSubmitResult({ error: "Please fill all required fields" });
      return;
    }

    if (new Date(form.toDate) < new Date(form.fromDate)) {
      setSubmitResult({ error: "To date cannot be before from date" });
      return;
    }

    setSubmitting(true);
    setSubmitResult(null);

    try {
      const body: Record<string, string> = {
        tenantId,
        leaveType: form.leaveType,
        fromDate: form.fromDate,
        toDate: form.toDate,
        reason: form.reason,
      };

      if (form.medicalCertUrl) {
        body.photoUrl = form.medicalCertUrl;
      }

      const res = await fetch("/api/v1/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json() as { success?: boolean; error?: string };

      if (!res.ok) {
        setSubmitResult({ error: (data.error as string) ?? "Failed to submit leave" });
      } else {
        setSubmitResult({ success: true });
        setForm({ leaveType: "CASUAL", fromDate: "", toDate: "", reason: "", medicalCertUrl: "" });
        setActiveTab("history");
        router.refresh();
      }
    } catch {
      setSubmitResult({ error: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(leaveId: string) {
    setCancelling(leaveId);
    try {
      const res = await fetch(`/api/v1/leaves/${leaveId}/cancel`, { method: "PATCH" });
      const data = await res.json() as { error?: string };
      if (!res.ok) {
        alert(typeof data.error === "string" ? data.error : "Could not cancel leave");
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setCancelling(null);
    }
  }

  function canCancel(leave: LeaveRecord): boolean {
    if (leave.status !== "PENDING") return false;
    const from = new Date(leave.fromDate);
    from.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return isAfter(from, today);
  }

  function getDuration(from: string, to: string) {
    const diff =
      Math.round(
        (new Date(to).getTime() - new Date(from).getTime()) / (1000 * 60 * 60 * 24)
      ) + 1;
    return diff === 1 ? "1 day" : `${diff} days`;
  }

  const pendingCount = initialLeaves.filter((l) => l.status === "PENDING").length;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Leave Management</h1>
        <p className="text-sm text-muted-foreground mt-1">Apply for leaves and view your history</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setActiveTab("apply")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "apply"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Send className="h-4 w-4" />
          Apply Leave
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "history"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <FileText className="h-4 w-4" />
          {isAdmin ? "All Leave Applications" : "My Leave History"}
          {pendingCount > 0 && (
            <span className="ml-1 inline-flex items-center justify-center bg-yellow-100 text-yellow-700 text-xs font-medium px-1.5 py-0.5 rounded-full">
              {pendingCount}
            </span>
          )}
        </button>
      </div>

      {/* Apply Leave Form */}
      {activeTab === "apply" && (
        <div className="bg-white rounded-lg border border-border shadow-sm p-6">
          <h2 className="text-base font-semibold text-foreground mb-5">New Leave Application</h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Leave Type */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Leave Type <span className="text-red-500">*</span>
              </label>
              <select
                value={form.leaveType}
                onChange={(e) => updateForm("leaveType", e.target.value)}
                className="w-full border border-border rounded-lg px-3 py-2 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
              >
                {(Object.keys(leaveTypeLabels) as LeaveType[]).map((type) => (
                  <option key={type} value={type}>
                    {leaveTypeLabels[type]}
                  </option>
                ))}
              </select>
            </div>

            {/* Date range */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  <CalendarDays className="inline h-3.5 w-3.5 mr-1 -mt-0.5 text-muted-foreground" />
                  From Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={form.fromDate}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => updateForm("fromDate", e.target.value)}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  <CalendarDays className="inline h-3.5 w-3.5 mr-1 -mt-0.5 text-muted-foreground" />
                  To Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={form.toDate}
                  min={form.fromDate || new Date().toISOString().split("T")[0]}
                  onChange={(e) => updateForm("toDate", e.target.value)}
                  className="w-full border border-border rounded-lg px-3 py-2 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                  required
                />
              </div>
            </div>

            {/* Duration preview */}
            {form.fromDate && form.toDate && new Date(form.toDate) >= new Date(form.fromDate) && (
              <div className="flex items-center gap-2 text-xs text-primary bg-primary/5 px-3 py-2 rounded-lg border border-primary/10">
                <CalendarRange className="h-3.5 w-3.5" />
                Duration: {getDuration(form.fromDate, form.toDate)}
              </div>
            )}

            {/* Reason */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                value={form.reason}
                onChange={(e) => updateForm("reason", e.target.value)}
                rows={4}
                placeholder="Please provide a detailed reason for your leave request..."
                className="w-full border border-border rounded-lg px-3 py-2 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none transition-colors"
                required
              />
              <p className="text-xs text-muted-foreground mt-1">{form.reason.length} chars (min 10)</p>
            </div>

            {/* Medical certificate URL (optional for MEDICAL leave) */}
            {form.leaveType === "MEDICAL" && (
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  <Stethoscope className="inline h-3.5 w-3.5 mr-1 -mt-0.5 text-muted-foreground" />
                  Medical Certificate URL{" "}
                  <span className="text-muted-foreground font-normal">(optional)</span>
                </label>
                <div className="relative">
                  <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="url"
                    value={form.medicalCertUrl}
                    onChange={(e) => updateForm("medicalCertUrl", e.target.value)}
                    placeholder="https://... (upload to Supabase Storage first)"
                    className="w-full border border-border rounded-lg pl-9 pr-3 py-2 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Upload your medical certificate to file storage and paste the URL here.
                </p>
              </div>
            )}

            {/* Submit result */}
            {submitResult && (
              <div
                className={`flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm ${
                  submitResult.success
                    ? "bg-green-50 text-green-800 border border-green-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                {submitResult.success ? (
                  <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                )}
                <span>
                  {submitResult.success
                    ? "Leave application submitted successfully! It is pending admin approval."
                    : submitResult.error}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Submit Application
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* Leave History */}
      {activeTab === "history" && (
        <div className="space-y-3">
          {initialLeaves.length === 0 ? (
            <div className="bg-white rounded-lg border border-dashed border-border p-12 text-center">
              <FileText className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground text-sm">No leave applications found</p>
            </div>
          ) : (
            initialLeaves.map((leave) => {
              const config = statusConfig[leave.status];
              return (
                <div
                  key={leave.id}
                  className="bg-white rounded-lg border border-border shadow-sm p-5 hover:border-primary/20 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">
                          {leaveTypeLabels[leave.leaveType]} Leave
                        </span>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${config.className}`}
                        >
                          {config.label}
                        </span>
                        {isAdmin && (
                          <span className="text-xs text-muted-foreground">{leave.applicantName}</span>
                        )}
                      </div>

                      <p className="text-sm text-muted-foreground mt-1.5 flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                        {new Date(leave.fromDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        &mdash;{" "}
                        {new Date(leave.toDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                        <span className="ml-1 text-xs text-primary font-medium">
                          ({getDuration(leave.fromDate, leave.toDate)})
                        </span>
                      </p>

                      <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2">{leave.reason}</p>

                      {leave.approvalRemarks && (
                        <p className="text-xs text-muted-foreground mt-2 italic border-l-2 border-border pl-2">
                          Admin remarks: {leave.approvalRemarks}
                          {leave.approvedBy && ` \u2014 ${leave.approvedBy}`}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0 flex flex-col items-end gap-2">
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(leave.createdAt).toLocaleDateString("en-IN")}
                      </p>
                      {!isAdmin && canCancel(leave) && (
                        <button
                          onClick={() => handleCancel(leave.id)}
                          disabled={cancelling === leave.id}
                          className="flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium border border-border text-muted-foreground hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors disabled:opacity-50"
                        >
                          {cancelling === leave.id ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Cancelling...
                            </>
                          ) : (
                            <>
                              <X className="h-3 w-3" />
                              Cancel
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
