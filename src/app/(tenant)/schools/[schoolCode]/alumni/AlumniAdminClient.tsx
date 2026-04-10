"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";

interface AlumniRecord {
  id: string;
  graduationYear: number;
  currentInstitution: string | null;
  currentCity: string | null;
  linkedInUrl: string | null;
  isVerified: boolean;
  selfRegistered: boolean;
  registeredAt: string;
  verifiedAt: string | null;
  student: {
    name: string;
    admissionNumber: string;
    className: string | null;
    branchName: string | null;
    admissionDate: string;
  };
}

interface Props {
  schoolCode: string;
  activeTab: "pending" | "verified" | "all";
  pendingCount: number;
  verifiedCount: number;
  alumni: AlumniRecord[];
}

export default function AlumniAdminClient({
  schoolCode,
  activeTab,
  pendingCount,
  verifiedCount,
  alumni,
}: Props) {
  const router = useRouter();
  const [processing, setProcessing] = useState<string | null>(null);

  async function handleVerify(id: string) {
    setProcessing(id);
    try {
      const res = await fetch(`/api/v1/alumni/${id}/verify`, { method: "PATCH" });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        alert(data.error ?? "Failed to verify alumni");
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setProcessing(null);
    }
  }

  async function handleReject(id: string, name: string) {
    if (!confirm(`Reject and delete alumni profile for "${name}"? This cannot be undone.`)) {
      return;
    }
    setProcessing(id);
    try {
      const res = await fetch(`/api/v1/alumni/${id}/verify`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        alert(data.error ?? "Failed to reject alumni");
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setProcessing(null);
    }
  }

  const tabs: Array<{ id: string; label: string; count?: number; href: string }> = [
    {
      id: "pending",
      label: "Pending Verification",
      count: pendingCount,
      href: `?tab=pending`,
    },
    {
      id: "verified",
      label: "Verified",
      count: verifiedCount,
      href: `?tab=verified`,
    },
    { id: "all", label: "All", href: `?tab=all` },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Alumni Verification</h1>
        <p className="text-gray-500 text-sm mt-1">
          Verify self-registered alumni profiles and manage the alumni directory.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-amber-50 rounded-xl p-4">
          <p className="text-xs font-medium text-amber-600 uppercase tracking-wide">
            Pending
          </p>
          <p className="text-3xl font-bold text-amber-700 mt-1">{pendingCount}</p>
        </div>
        <div className="bg-green-50 rounded-xl p-4">
          <p className="text-xs font-medium text-green-600 uppercase tracking-wide">
            Verified
          </p>
          <p className="text-3xl font-bold text-green-700 mt-1">{verifiedCount}</p>
        </div>
        <div className="bg-blue-50 rounded-xl p-4">
          <p className="text-xs font-medium text-blue-600 uppercase tracking-wide">
            Total
          </p>
          <p className="text-3xl font-bold text-blue-700 mt-1">
            {pendingCount + verifiedCount}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {tabs.map((tab) => (
          <a
            key={tab.id}
            href={tab.href}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors relative ${
              activeTab === tab.id
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span
                className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full align-top ${
                  tab.id === "pending"
                    ? "bg-amber-500 text-white"
                    : "bg-gray-300 text-gray-700"
                }`}
              >
                {tab.count}
              </span>
            )}
          </a>
        ))}
      </div>

      {/* Alumni table */}
      {alumni.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-200 rounded-xl p-12 text-center">
          <p className="text-gray-400 text-sm">
            No{" "}
            {activeTab === "pending"
              ? "pending"
              : activeTab === "verified"
              ? "verified"
              : ""}{" "}
            alumni profiles.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b text-left text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Admission No.</th>
                  <th className="px-4 py-3">Class / Branch</th>
                  <th className="px-4 py-3">Grad Year</th>
                  <th className="px-4 py-3">Current Institution</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {alumni.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {/* Initials avatar */}
                        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700 shrink-0">
                          {a.student.name
                            .split(" ")
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{a.student.name}</p>
                          {a.selfRegistered && (
                            <span className="text-xs text-blue-500">Self-registered</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">
                      {a.student.admissionNumber}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <p>{a.student.className ?? "—"}</p>
                      {a.student.branchName && (
                        <p className="text-xs text-gray-400">{a.student.branchName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-700 font-medium">{a.graduationYear}</td>
                    <td className="px-4 py-3 text-gray-600">
                      <p>{a.currentInstitution ?? <span className="text-gray-300">—</span>}</p>
                      {a.currentCity && (
                        <p className="text-xs text-gray-400">{a.currentCity}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                      {format(parseISO(a.registeredAt), "d MMM yyyy")}
                    </td>
                    <td className="px-4 py-3">
                      {a.isVerified ? (
                        <div>
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                            Verified
                          </span>
                          {a.verifiedAt && (
                            <p className="text-xs text-gray-400 mt-0.5">
                              {format(parseISO(a.verifiedAt), "d MMM")}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!a.isVerified ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleVerify(a.id)}
                            disabled={processing === a.id}
                            className="px-3 py-1 text-xs font-medium bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors disabled:opacity-50"
                          >
                            {processing === a.id ? "..." : "Verify"}
                          </button>
                          <button
                            onClick={() => handleReject(a.id, a.student.name)}
                            disabled={processing === a.id}
                            className="px-3 py-1 text-xs font-medium bg-red-100 hover:bg-red-200 text-red-600 rounded-lg transition-colors disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        a.linkedInUrl && (
                          <a
                            href={a.linkedInUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:text-blue-800 underline"
                          >
                            LinkedIn
                          </a>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
