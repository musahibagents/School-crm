"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  PenLine,
  Loader2,
  CalendarDays,
  User,
  GraduationCap,
  Camera,
  FileSignature,
  X,
  Inbox,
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
  photoUrl: string | null;
  digitalSignature: string | null;
  createdAt: string;
  applicant: {
    name: string;
    role: string;
    uniqueId: string;
    phone: string | null;
  };
  student: {
    name: string;
    admissionNumber: string;
  } | null;
}

interface Props {
  schoolCode: string;
  statusFilter: string;
  leaves: LeaveRecord[];
}

const LEAVE_TYPE_LABELS: Record<string, string> = {
  MEDICAL: "Medical",
  CASUAL: "Casual",
  BEREAVEMENT: "Bereavement",
  PRIVILEGE: "Privilege",
  MATERNITY: "Maternity",
  PATERNITY: "Paternity",
  UNPAID: "Unpaid",
};

const LEAVE_TYPE_COLORS: Record<string, string> = {
  MEDICAL: "bg-red-50 text-red-700 border border-red-200",
  CASUAL: "bg-blue-50 text-blue-700 border border-blue-200",
  BEREAVEMENT: "bg-gray-100 text-gray-700 border border-gray-200",
  PRIVILEGE: "bg-purple-50 text-purple-700 border border-purple-200",
  MATERNITY: "bg-pink-50 text-pink-700 border border-pink-200",
  PATERNITY: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  UNPAID: "bg-orange-50 text-orange-700 border border-orange-200",
};

const STATUS_CONFIG: Record<LeaveStatus, { label: string; className: string }> = {
  APPROVED: { label: "Approved", className: "bg-green-50 text-green-700 border border-green-200" },
  PENDING: { label: "Pending", className: "bg-yellow-50 text-yellow-700 border border-yellow-200" },
  REJECTED: { label: "Rejected", className: "bg-red-50 text-red-700 border border-red-200" },
  CANCELLED: { label: "Cancelled", className: "bg-gray-50 text-muted-foreground border border-border" },
};

export default function AdminLeavesClient({ schoolCode, statusFilter, leaves }: Props) {
  const router = useRouter();
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [photoModal, setPhotoModal] = useState<string | null>(null);
  const [sigModal, setSigModal] = useState<string | null>(null);

  const TABS: Array<{ id: string; label: string }> = [
    { id: "PENDING", label: "Pending" },
    { id: "APPROVED", label: "Approved" },
    { id: "REJECTED", label: "Rejected" },
    { id: "ALL", label: "All" },
  ];

  const pendingCount = leaves.filter((l) => l.status === "PENDING").length;

  async function handleAction(id: string, action: "APPROVED" | "REJECTED") {
    setActioningId(id);
    try {
      const res = await fetch(`/api/v1/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: action,
          approvalRemarks: remarksMap[id] ?? "",
        }),
      });

      if (res.ok) {
        router.refresh();
      } else {
        const d = await res.json() as { error?: string };
        alert(d.error ?? "Action failed");
      }
    } finally {
      setActioningId(null);
    }
  }

  function getDuration(from: string, to: string) {
    const diff =
      Math.round(
        (new Date(to).getTime() - new Date(from).getTime()) / (1000 * 60 * 60 * 24)
      ) + 1;
    return diff === 1 ? "1 day" : `${diff} days`;
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Leave Approval Queue</h1>
        <p className="text-sm text-muted-foreground mt-1">Review and approve or reject leave applications</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted rounded-lg p-1 w-fit">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/schools/${schoolCode}/leaves?status=${t.id}`}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors relative ${
              statusFilter === t.id
                ? "bg-white text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
            {t.id === "PENDING" && pendingCount > 0 && (
              <span className="ml-1.5 bg-yellow-500 text-white rounded-full text-xs px-1.5 py-0.5 align-top font-medium">
                {pendingCount}
              </span>
            )}
          </Link>
        ))}
      </div>

      {leaves.length === 0 ? (
        <div className="bg-white rounded-lg border border-border shadow-sm py-16 text-center">
          <Inbox className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground font-medium">
            No {statusFilter.toLowerCase()} leave applications
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wider">Applicant</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wider">Student</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wider">Type</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wider">Duration</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wider">Reason</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wider">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wider">Applied</th>
                  {statusFilter === "PENDING" && (
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wider">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leaves.map((leave) => {
                  const statusCfg = STATUS_CONFIG[leave.status];
                  return (
                    <tr key={leave.id} className="hover:bg-muted/30 align-top transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2">
                          <User className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                          <div>
                            <p className="font-medium text-foreground">{leave.applicant.name}</p>
                            <p className="text-xs text-muted-foreground">{leave.applicant.role.replace("_", " ")}</p>
                            {leave.applicant.phone && (
                              <p className="text-xs text-muted-foreground">{leave.applicant.phone}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {leave.student ? (
                          <div className="flex items-start gap-2">
                            <GraduationCap className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div>
                              <p className="font-medium text-foreground">{leave.student.name}</p>
                              <p className="text-xs text-muted-foreground font-mono">{leave.student.admissionNumber}</p>
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">&mdash;</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${LEAVE_TYPE_COLORS[leave.leaveType] ?? "bg-gray-100 text-muted-foreground"}`}>
                          {LEAVE_TYPE_LABELS[leave.leaveType] ?? leave.leaveType}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                          <div>
                            <p className="text-foreground">{format(new Date(leave.fromDate), "d MMM")}</p>
                            <p className="text-xs text-muted-foreground">to {format(new Date(leave.toDate), "d MMM yyyy")}</p>
                            <p className="text-xs text-primary font-medium mt-0.5">{getDuration(leave.fromDate, leave.toDate)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-[200px]">
                        <p className="line-clamp-2 text-xs text-muted-foreground">{leave.reason}</p>
                        {(leave.photoUrl ?? leave.digitalSignature) && (
                          <div className="flex gap-2 mt-1.5">
                            {leave.photoUrl && (
                              <button
                                onClick={() => setPhotoModal(leave.photoUrl)}
                                className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
                              >
                                <Camera className="h-3 w-3" />
                                Photo
                              </button>
                            )}
                            {leave.digitalSignature && (
                              <button
                                onClick={() => setSigModal(leave.digitalSignature)}
                                className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
                              >
                                <FileSignature className="h-3 w-3" />
                                Signature
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${statusCfg.className}`}>
                          {statusCfg.label}
                        </span>
                        {leave.approvalRemarks && (
                          <p className="text-xs text-muted-foreground mt-1 max-w-[100px] line-clamp-2 italic">{leave.approvalRemarks}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {format(new Date(leave.createdAt), "d MMM yyyy")}
                        </div>
                      </td>
                      {statusFilter === "PENDING" && (
                        <td className="px-4 py-3">
                          {leave.status === "PENDING" ? (
                            <div className="space-y-2 min-w-[160px]">
                              <div className="relative">
                                <PenLine className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                                <input
                                  type="text"
                                  placeholder="Remarks (optional)"
                                  value={remarksMap[leave.id] ?? ""}
                                  onChange={(e) =>
                                    setRemarksMap((m) => ({ ...m, [leave.id]: e.target.value }))
                                  }
                                  className="w-full border border-border rounded-lg pl-7 pr-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                                />
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleAction(leave.id, "APPROVED")}
                                  disabled={actioningId === leave.id}
                                  className="flex-1 inline-flex items-center justify-center gap-1 bg-green-600 text-white px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                                >
                                  {actioningId === leave.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="h-3 w-3" />
                                  )}
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleAction(leave.id, "REJECTED")}
                                  disabled={actioningId === leave.id}
                                  className="flex-1 inline-flex items-center justify-center gap-1 bg-red-600 text-white px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
                                >
                                  {actioningId === leave.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <XCircle className="h-3 w-3" />
                                  )}
                                  Reject
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Photo Modal */}
      {photoModal && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
          onClick={() => setPhotoModal(null)}
        >
          <div
            className="bg-white rounded-lg border border-border shadow-sm p-4 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Camera className="h-4 w-4 text-muted-foreground" />
                Live Photo Evidence
              </h3>
              <button
                onClick={() => setPhotoModal(null)}
                className="p-1 rounded-md hover:bg-muted transition-colors"
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            <img src={photoModal} alt="Leave photo evidence" className="w-full rounded-lg border border-border" />
          </div>
        </div>
      )}

      {/* Signature Modal */}
      {sigModal && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
          onClick={() => setSigModal(null)}
        >
          <div
            className="bg-white rounded-lg border border-border shadow-sm p-4 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <FileSignature className="h-4 w-4 text-muted-foreground" />
                Digital Signature
              </h3>
              <button
                onClick={() => setSigModal(null)}
                className="p-1 rounded-md hover:bg-muted transition-colors"
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            <img src={sigModal} alt="Digital signature" className="w-full border border-border rounded-lg bg-muted/30" />
          </div>
        </div>
      )}
    </div>
  );
}
