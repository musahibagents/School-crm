"use client";

import { useState, useEffect, useCallback, forwardRef, useImperativeHandle } from "react";
import { useRouter } from "next/navigation";

interface Report {
  id: string;
  tenantId: string;
  studentId: string | null;
  reportType: string;
  period: string;
  generatedAt: string;
  content: string;
  aiGenerated: boolean;
  isSharedWithParent: boolean;
  sharedAt: string | null;
  student: {
    id: string;
    name: string;
    uniqueId: string;
    class: { id: string; name: string } | null;
    section: { id: string; name: string } | null;
  } | null;
}

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface ReportsListProps {
  tenantId: string;
  schoolCode: string;
  role: string;
  classes: ClassOption[];
}

const ReportsList = forwardRef<{ refresh: () => void }, ReportsListProps>(function ReportsList({
  tenantId,
  schoolCode,
  role,
  classes,
}, ref) {
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const sections = classes.find((c) => c.id === classId)?.sections ?? [];

  const fetchReports = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ tenantId, page: String(page), limit: "20" });
    if (classId) params.set("classId", classId);
    if (sectionId) params.set("sectionId", sectionId);
    if (search) params.set("search", search);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);

    try {
      const res = await fetch(`/api/v1/performance-reports?${params}`);
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      }
    } catch (err) {
      console.error("Failed to fetch reports:", err);
    } finally {
      setLoading(false);
    }
  }, [tenantId, page, classId, sectionId, search, dateFrom, dateTo]);

  useImperativeHandle(ref, () => ({
    refresh: () => {
      setPage(1);
      fetchReports();
    },
  }));

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleShare = async (reportId: string) => {
    if (!confirm("Share this report with the student's parent(s)? They will receive a notification.")) {
      return;
    }
    try {
      const res = await fetch(`/api/v1/performance-reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "share" }),
      });
      if (res.ok) {
        fetchReports();
      }
    } catch (err) {
      console.error("Failed to share report:", err);
    }
  };

  const handleRegenerate = async (reportId: string) => {
    if (!confirm("Regenerate this report? The existing content will be replaced.")) {
      return;
    }
    try {
      const res = await fetch(`/api/v1/performance-reports/${reportId}/regenerate`, {
        method: "POST",
      });
      if (res.ok) {
        fetchReports();
      }
    } catch (err) {
      console.error("Failed to regenerate report:", err);
    }
  };

  const getStatusBadge = (report: Report) => {
    if (report.isSharedWithParent) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
          Shared
        </span>
      );
    }
    if (report.content) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
          Generated
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">
        Pending
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-xl border p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Class</label>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId("");
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Classes</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Section</label>
            <select
              value={sectionId}
              onChange={(e) => {
                setSectionId(e.target.value);
                setPage(1);
              }}
              disabled={!classId}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            >
              <option value="">All Sections</option>
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Search Student</label>
            <input
              type="text"
              placeholder="Student name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Results summary */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {total} report{total !== 1 ? "s" : ""} found
        </p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="mt-2 text-sm text-gray-500">Loading reports...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-400 text-sm">No performance reports found.</p>
            {role === "TENANT_ADMIN" && (
              <p className="text-gray-400 text-xs mt-1">
                Use the &quot;Generate Reports&quot; button to create AI-powered reports.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b">
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Student</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Class</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Period</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Generated</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reports.map((report) => (
                  <tr
                    key={report.id}
                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() =>
                      router.push(
                        `/schools/${schoolCode}/performance-reports/${report.id}`
                      )
                    }
                  >
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-foreground">
                          {report.student?.name ?? "Unknown"}
                        </p>
                        <p className="text-xs text-gray-400">
                          {report.student?.uniqueId}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {report.student?.class?.name ?? "-"}
                      {report.student?.section
                        ? ` - ${report.student.section.name}`
                        : ""}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{report.period}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(report.generatedAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(report)}</td>
                    <td className="px-4 py-3 text-right">
                      <div
                        className="flex items-center justify-end gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() =>
                            router.push(
                              `/schools/${schoolCode}/performance-reports/${report.id}`
                            )
                          }
                          className="text-xs px-2 py-1 rounded bg-gray-100 text-gray-700 hover:bg-gray-200"
                        >
                          View
                        </button>
                        {role === "TENANT_ADMIN" && !report.isSharedWithParent && (
                          <button
                            onClick={() => handleShare(report.id)}
                            className="text-xs px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100"
                          >
                            Share
                          </button>
                        )}
                        {role === "TENANT_ADMIN" && (
                          <button
                            onClick={() => handleRegenerate(report.id)}
                            className="text-xs px-2 py-1 rounded bg-orange-50 text-orange-700 hover:bg-orange-100"
                          >
                            Regenerate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 rounded-lg border text-sm font-medium disabled:opacity-50 hover:bg-gray-50"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 rounded-lg border text-sm font-medium disabled:opacity-50 hover:bg-gray-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
});

export default ReportsList;
