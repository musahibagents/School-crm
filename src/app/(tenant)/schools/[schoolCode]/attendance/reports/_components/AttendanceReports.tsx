"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

// ---------- Types ----------

interface Section {
  id: string;
  name: string;
}

interface ClassOption {
  id: string;
  name: string;
  numericGrade: number;
  sections: Section[];
}

interface AcademicYear {
  id: string;
  name: string;
  isCurrent: boolean;
}

interface ClassSummaryRow {
  studentId: string;
  name: string;
  admissionNumber: string;
  rollNumber: string | null;
  section: string;
  totalDays: number;
  workingDays: number;
  present: number;
  absent: number;
  late: number;
  halfDay: number;
  medicalLeave: number;
  percentage: number;
}

interface MonthlyTrendPoint {
  month: string;
  label: string;
  percentage: number;
  totalRecords: number;
}

interface StudentSearchItem {
  id: string;
  name: string;
  admissionNumber: string;
  className?: string;
  sectionName?: string;
}

interface StudentDetailData {
  student: {
    id: string;
    name: string;
    admissionNumber: string;
    className?: string;
    sectionName?: string;
  };
  dayByDay: Array<{ date: string; status: string; remarks?: string | null }>;
  monthlySummary: Array<{
    month: string;
    label: string;
    PRESENT: number;
    ABSENT: number;
    LATE: number;
    HALF_DAY: number;
    MEDICAL_LEAVE: number;
    HOLIDAY: number;
    total: number;
    workingDays: number;
    percentage: number;
  }>;
  stats: {
    totalDays: number;
    workingDays: number;
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    medicalLeave: number;
    holiday: number;
    percentage: number;
  };
}

interface StaffSummaryRow {
  staffProfileId: string;
  name: string;
  designation: string;
  department: string;
  phone: string | null;
  totalDays: number;
  present: number;
  absent: number;
  late: number;
  halfDay: number;
  percentage: number;
  isConsistentlyLate: boolean;
}

interface DefaulterRow {
  studentId: string;
  name: string;
  admissionNumber: string;
  className: string;
  sectionName: string;
  absentDays: number;
  workingDays: number;
  percentage: number;
  parentName: string;
  parentPhone: string;
}

interface Props {
  tenantId: string;
  schoolCode: string;
  role: string;
  classes: ClassOption[];
  academicYears: AcademicYear[];
}

// ---------- Helpers ----------

function getPercentageColor(pct: number): string {
  if (pct >= 90) return "text-emerald-600";
  if (pct >= 75) return "text-amber-600";
  return "text-red-600";
}

function getPercentageBg(pct: number): string {
  if (pct >= 90) return "bg-emerald-50 border-emerald-200";
  if (pct >= 75) return "bg-amber-50 border-amber-200";
  return "bg-red-50 border-red-200";
}

function getStatusColor(status: string): string {
  switch (status) {
    case "PRESENT": return "bg-emerald-500";
    case "ABSENT": return "bg-red-500";
    case "LATE": return "bg-amber-500";
    case "HALF_DAY": return "bg-orange-400";
    case "MEDICAL_LEAVE": return "bg-blue-400";
    case "HOLIDAY": return "bg-gray-300";
    default: return "bg-gray-100";
  }
}

function getCurrentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// ---------- Component ----------

export default function AttendanceReports({
  tenantId,
  schoolCode,
  role,
  classes,
  academicYears,
}: Props) {
  const [activeTab, setActiveTab] = useState("class-summary");
  const isAdmin = role === "TENANT_ADMIN";

  const tabs = useMemo(() => {
    const base = [
      { id: "class-summary", label: "Class-wise Summary" },
      { id: "monthly-trend", label: "Monthly Trends" },
      { id: "student-detail", label: "Student-wise Detail" },
    ];
    if (isAdmin) {
      base.push({ id: "staff-summary", label: "Staff Attendance" });
    }
    base.push({ id: "defaulters", label: "Defaulters Report" });
    return base;
  }, [isAdmin]);

  return (
    <div className="space-y-4">
      {/* Tab Navigation */}
      <div className="border-b">
        <nav className="-mb-px flex space-x-4 overflow-x-auto" aria-label="Tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap border-b-2 py-3 px-4 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:border-gray-300 hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === "class-summary" && (
        <ClassSummaryTab tenantId={tenantId} classes={classes} />
      )}
      {activeTab === "monthly-trend" && (
        <MonthlyTrendTab
          tenantId={tenantId}
          classes={classes}
          academicYears={academicYears}
        />
      )}
      {activeTab === "student-detail" && (
        <StudentDetailTab tenantId={tenantId} />
      )}
      {activeTab === "staff-summary" && isAdmin && (
        <StaffSummaryTab tenantId={tenantId} />
      )}
      {activeTab === "defaulters" && (
        <DefaultersTab tenantId={tenantId} classes={classes} isAdmin={isAdmin} />
      )}
    </div>
  );
}

// ========== TAB 1: CLASS-WISE SUMMARY ==========

interface SubjectWiseRow {
  subjectId: string;
  subjectName: string;
  present: number;
  total: number;
  percentage: number;
}

function ClassSummaryTab({
  tenantId,
  classes,
}: {
  tenantId: string;
  classes: ClassOption[];
}) {
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [month, setMonth] = useState(getCurrentMonth());
  const [periodNumber, setPeriodNumber] = useState("");
  const [data, setData] = useState<ClassSummaryRow[]>([]);
  const [subjectWise, setSubjectWise] = useState<SubjectWiseRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortAsc, setSortAsc] = useState(true);

  const selectedClass = classes.find((c) => c.id === classId);

  const fetchData = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        tenantId,
        type: "class-summary",
        classId,
        ...(sectionId && { sectionId }),
        ...(month && { month }),
        ...(periodNumber && { periodNumber }),
      });
      const res = await fetch(`/api/v1/attendance/reports?${params}`);
      const json = await res.json();
      if (res.ok) {
        setData(json.data ?? []);
        setSubjectWise(json.subjectWise ?? []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [tenantId, classId, sectionId, month, periodNumber]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const sortedData = useMemo(() => {
    return [...data].sort((a, b) =>
      sortAsc ? a.percentage - b.percentage : b.percentage - a.percentage
    );
  }, [data, sortAsc]);

  const handleExportCSV = () => {
    const params = new URLSearchParams({
      tenantId,
      type: "class-summary",
      ...(classId && { classId }),
      ...(sectionId && { sectionId }),
      ...(month && { month }),
    });
    window.open(`/api/v1/attendance/reports/export?${params}`, "_blank");
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Class</label>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId("");
              }}
              className="block w-48 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Select Class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Section</label>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="block w-40 rounded-md border border-input bg-background px-3 py-2 text-sm"
              disabled={!selectedClass}
            >
              <option value="">All Sections</option>
              {selectedClass?.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Month</label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="block w-48 rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Period (optional)</label>
            <select
              value={periodNumber}
              onChange={(e) => setPeriodNumber(e.target.value)}
              className="block w-40 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">All (Daily)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                <option key={p} value={String(p)}>
                  Period {p}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleExportCSV}
            disabled={!classId || data.length === 0}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download CSV
          </button>
        </div>
      </div>

      {/* Subject-wise Summary Cards (when period filter is active) */}
      {subjectWise.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {subjectWise.map((sw) => (
            <div
              key={sw.subjectId}
              className={`rounded-lg border p-4 ${getPercentageBg(sw.percentage)}`}
            >
              <p className="text-sm font-semibold truncate">{sw.subjectName}</p>
              <p className={`text-2xl font-bold mt-1 ${getPercentageColor(sw.percentage)}`}>
                {sw.percentage}%
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {sw.present} / {sw.total} present
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Data Table */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : !classId ? (
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          Select a class to view attendance summary
        </div>
      ) : data.length === 0 ? (
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          No attendance data found for the selected filters
        </div>
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="py-3 px-4 text-left font-medium">#</th>
                <th className="py-3 px-4 text-left font-medium">Student Name</th>
                <th className="py-3 px-4 text-left font-medium">Roll No</th>
                <th className="py-3 px-4 text-center font-medium">Total Days</th>
                <th className="py-3 px-4 text-center font-medium">Present</th>
                <th className="py-3 px-4 text-center font-medium">Absent</th>
                <th className="py-3 px-4 text-center font-medium">Late</th>
                <th className="py-3 px-4 text-center font-medium">Half Day</th>
                <th className="py-3 px-4 text-center font-medium">
                  <button
                    onClick={() => setSortAsc(!sortAsc)}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    Attendance %
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={sortAsc ? "M8 15l4 4 4-4M12 19V5" : "M8 9l4-4 4 4M12 5v14"}/></svg>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedData.map((row, i) => (
                <tr key={row.studentId} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="py-3 px-4 text-muted-foreground">{i + 1}</td>
                  <td className="py-3 px-4 font-medium">{row.name}</td>
                  <td className="py-3 px-4 text-muted-foreground">{row.rollNumber ?? "-"}</td>
                  <td className="py-3 px-4 text-center">{row.workingDays}</td>
                  <td className="py-3 px-4 text-center text-emerald-600 font-medium">{row.present}</td>
                  <td className="py-3 px-4 text-center text-red-600 font-medium">{row.absent}</td>
                  <td className="py-3 px-4 text-center text-amber-600 font-medium">{row.late}</td>
                  <td className="py-3 px-4 text-center text-orange-500 font-medium">{row.halfDay}</td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getPercentageBg(row.percentage)} ${getPercentageColor(row.percentage)}`}
                    >
                      {row.percentage}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ========== TAB 2: MONTHLY TRENDS ==========

function MonthlyTrendTab({
  tenantId,
  classes,
  academicYears,
}: {
  tenantId: string;
  classes: ClassOption[];
  academicYears: AcademicYear[];
}) {
  const currentAy = academicYears.find((ay) => ay.isCurrent);
  const [academicYearId, setAcademicYearId] = useState(currentAy?.id ?? "");
  const [classId, setClassId] = useState("");
  const [data, setData] = useState<MonthlyTrendPoint[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        tenantId,
        type: "monthly-trend",
        ...(academicYearId && { academicYearId }),
        ...(classId && { classId }),
      });
      const res = await fetch(`/api/v1/attendance/reports?${params}`);
      const json = await res.json();
      if (res.ok) setData(json.data ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [tenantId, academicYearId, classId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Academic Year</label>
            <select
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              className="block w-48 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">All Time</option>
              {academicYears.map((ay) => (
                <option key={ay.id} value={ay.id}>
                  {ay.name} {ay.isCurrent ? "(Current)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Class (optional)</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="block w-48 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">All Classes (School-wide)</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : data.length === 0 ? (
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          No attendance data available for the selected period
        </div>
      ) : (
        <div className="rounded-lg border bg-card p-6">
          <h3 className="text-sm font-medium text-muted-foreground mb-4">
            Average Attendance % by Month
          </h3>
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12 }}
                stroke="#9ca3af"
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 12 }}
                stroke="#9ca3af"
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #e5e7eb",
                  boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
                }}
                formatter={(value: number) => [`${value}%`, "Attendance"]}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="percentage"
                name="Attendance %"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={{ fill: "#2563eb", r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>

          {/* Summary stats below chart */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {(() => {
              const avg = data.length > 0
                ? Math.round(data.reduce((s, d) => s + d.percentage, 0) / data.length)
                : 0;
              const highest = data.length > 0
                ? data.reduce((max, d) => d.percentage > max.percentage ? d : max, data[0]!)
                : null;
              const lowest = data.length > 0
                ? data.reduce((min, d) => d.percentage < min.percentage ? d : min, data[0]!)
                : null;
              return (
                <>
                  <div className="rounded-lg border p-4 text-center">
                    <p className="text-2xl font-bold text-primary">{avg}%</p>
                    <p className="text-xs text-muted-foreground mt-1">Average Attendance</p>
                  </div>
                  <div className="rounded-lg border p-4 text-center">
                    <p className="text-2xl font-bold text-emerald-600">{highest?.percentage ?? 0}%</p>
                    <p className="text-xs text-muted-foreground mt-1">Highest ({highest?.label ?? "-"})</p>
                  </div>
                  <div className="rounded-lg border p-4 text-center">
                    <p className="text-2xl font-bold text-red-600">{lowest?.percentage ?? 0}%</p>
                    <p className="text-xs text-muted-foreground mt-1">Lowest ({lowest?.label ?? "-"})</p>
                  </div>
                  <div className="rounded-lg border p-4 text-center">
                    <p className="text-2xl font-bold">{data.length}</p>
                    <p className="text-xs text-muted-foreground mt-1">Months Tracked</p>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

// ========== TAB 3: STUDENT-WISE DETAIL ==========

function StudentDetailTab({ tenantId }: { tenantId: string }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [students, setStudents] = useState<StudentSearchItem[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [detail, setDetail] = useState<StudentDetailData | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  // Fetch students for search
  useEffect(() => {
    const fetchStudents = async () => {
      setSearchLoading(true);
      try {
        const params = new URLSearchParams({ tenantId, type: "filters" });
        const res = await fetch(`/api/v1/attendance/reports?${params}`);
        const json = await res.json();
        if (res.ok) setStudents(json.students ?? []);
      } catch (e) {
        console.error(e);
      } finally {
        setSearchLoading(false);
      }
    };
    fetchStudents();
  }, [tenantId]);

  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return students.slice(0, 20);
    const q = searchQuery.toLowerCase();
    return students
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.admissionNumber.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [students, searchQuery]);

  const fetchDetail = useCallback(
    async (studentId: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          tenantId,
          type: "student-detail",
          studentId,
        });
        const res = await fetch(`/api/v1/attendance/reports?${params}`);
        const json = await res.json();
        if (res.ok) setDetail(json);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    },
    [tenantId]
  );

  const selectStudent = (id: string) => {
    setSelectedStudent(id);
    const s = students.find((st) => st.id === id);
    if (s) setSearchQuery(s.name);
    setShowDropdown(false);
    fetchDetail(id);
  };

  return (
    <div className="space-y-4">
      {/* Student Search */}
      <div className="rounded-lg border bg-card p-4">
        <label className="text-sm font-medium">Search Student</label>
        <div className="relative mt-1.5 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowDropdown(true);
            }}
            onFocus={() => setShowDropdown(true)}
            placeholder="Type student name or admission number..."
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          {showDropdown && filteredStudents.length > 0 && (
            <div className="absolute z-10 mt-1 w-full max-h-60 overflow-auto rounded-md border bg-popover shadow-md">
              {filteredStudents.map((s) => (
                <button
                  key={s.id}
                  onClick={() => selectStudent(s.id)}
                  className="flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-accent text-left"
                >
                  <span className="font-medium">{s.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {s.className} {s.sectionName ? `- ${s.sectionName}` : ""} | {s.admissionNumber}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : !detail ? (
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          {searchLoading ? "Loading students..." : "Search and select a student to view their attendance detail"}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Student Info + Stats */}
          <div className="rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold">{detail.student.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {detail.student.className} {detail.student.sectionName ? `- ${detail.student.sectionName}` : ""} | {detail.student.admissionNumber}
                </p>
              </div>
              <div className={`rounded-full border px-4 py-2 text-center ${getPercentageBg(detail.stats.percentage)}`}>
                <span className={`text-2xl font-bold ${getPercentageColor(detail.stats.percentage)}`}>
                  {detail.stats.percentage}%
                </span>
                <p className="text-xs text-muted-foreground">Overall</p>
              </div>
            </div>
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {[
              { label: "Working Days", value: detail.stats.workingDays, color: "text-foreground" },
              { label: "Present", value: detail.stats.present, color: "text-emerald-600" },
              { label: "Absent", value: detail.stats.absent, color: "text-red-600" },
              { label: "Late", value: detail.stats.late, color: "text-amber-600" },
              { label: "Half Day", value: detail.stats.halfDay, color: "text-orange-500" },
              { label: "Medical Leave", value: detail.stats.medicalLeave, color: "text-blue-500" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-lg border bg-card p-3 text-center">
                <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Calendar Heatmap */}
          <CalendarHeatmap dayByDay={detail.dayByDay} />

          {/* Monthly Breakdown */}
          {detail.monthlySummary.length > 0 && (
            <div className="rounded-lg border bg-card overflow-x-auto">
              <div className="p-4 border-b">
                <h4 className="font-medium">Monthly Breakdown</h4>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="py-2.5 px-4 text-left font-medium">Month</th>
                    <th className="py-2.5 px-4 text-center font-medium">Working Days</th>
                    <th className="py-2.5 px-4 text-center font-medium">Present</th>
                    <th className="py-2.5 px-4 text-center font-medium">Absent</th>
                    <th className="py-2.5 px-4 text-center font-medium">Late</th>
                    <th className="py-2.5 px-4 text-center font-medium">Half Day</th>
                    <th className="py-2.5 px-4 text-center font-medium">%</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.monthlySummary.map((m) => (
                    <tr key={m.month} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-2.5 px-4 font-medium">{m.label}</td>
                      <td className="py-2.5 px-4 text-center">{m.workingDays}</td>
                      <td className="py-2.5 px-4 text-center text-emerald-600">{m.PRESENT}</td>
                      <td className="py-2.5 px-4 text-center text-red-600">{m.ABSENT}</td>
                      <td className="py-2.5 px-4 text-center text-amber-600">{m.LATE}</td>
                      <td className="py-2.5 px-4 text-center text-orange-500">{m.HALF_DAY}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`font-semibold ${getPercentageColor(m.percentage)}`}>
                          {m.percentage}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ========== CALENDAR HEATMAP ==========

function CalendarHeatmap({
  dayByDay,
}: {
  dayByDay: Array<{ date: string; status: string }>;
}) {
  const statusMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of dayByDay) {
      map.set(d.date, d.status);
    }
    return map;
  }, [dayByDay]);

  // Determine the date range: from the earliest to latest record, or current month
  const months = useMemo(() => {
    if (dayByDay.length === 0) return [];

    const dates = dayByDay.map((d) => new Date(d.date));
    const minDate = new Date(Math.min(...dates.map((d) => d.getTime())));
    const maxDate = new Date(Math.max(...dates.map((d) => d.getTime())));

    const result: Array<{ year: number; month: number; label: string }> = [];
    const cur = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    const end = new Date(maxDate.getFullYear(), maxDate.getMonth() + 1, 0);

    while (cur <= end) {
      result.push({
        year: cur.getFullYear(),
        month: cur.getMonth(),
        label: cur.toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
      });
      cur.setMonth(cur.getMonth() + 1);
    }
    return result;
  }, [dayByDay]);

  if (months.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-8 text-center text-muted-foreground">
        No attendance records to display
      </div>
    );
  }

  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="rounded-lg border bg-card p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-medium">Attendance Calendar</h4>
        <div className="flex items-center gap-3 text-xs">
          {[
            { label: "Present", color: "bg-emerald-500" },
            { label: "Absent", color: "bg-red-500" },
            { label: "Late", color: "bg-amber-500" },
            { label: "Half Day", color: "bg-orange-400" },
            { label: "Holiday", color: "bg-gray-300" },
            { label: "No Data", color: "bg-gray-100 border border-gray-200" },
          ].map((item) => (
            <span key={item.label} className="flex items-center gap-1">
              <span className={`inline-block h-3 w-3 rounded-sm ${item.color}`} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-6 overflow-x-auto">
        {months.map((m) => {
          const firstDay = new Date(m.year, m.month, 1);
          const daysInMonth = new Date(m.year, m.month + 1, 0).getDate();
          const startDow = firstDay.getDay();

          const cells: Array<{ day: number | null; status: string | null }> = [];
          // Pad start
          for (let i = 0; i < startDow; i++) cells.push({ day: null, status: null });
          for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${m.year}-${String(m.month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            cells.push({ day: d, status: statusMap.get(dateStr) ?? null });
          }

          return (
            <div key={`${m.year}-${m.month}`}>
              <p className="text-sm font-medium mb-2">{m.label}</p>
              <div className="grid grid-cols-7 gap-1">
                {dayLabels.map((dl) => (
                  <div key={dl} className="text-center text-[10px] text-muted-foreground font-medium py-0.5">
                    {dl}
                  </div>
                ))}
                {cells.map((cell, idx) => (
                  <div
                    key={idx}
                    className={`aspect-square rounded-sm flex items-center justify-center text-[10px] font-medium ${
                      cell.day === null
                        ? ""
                        : cell.status
                          ? `${getStatusColor(cell.status)} text-white`
                          : "bg-gray-100 text-gray-400"
                    }`}
                    title={
                      cell.day
                        ? `${m.label} ${cell.day} - ${cell.status ?? "No data"}`
                        : undefined
                    }
                  >
                    {cell.day ?? ""}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ========== TAB 4: STAFF ATTENDANCE ==========

function StaffSummaryTab({ tenantId }: { tenantId: string }) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<StaffSummaryRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        tenantId,
        type: "staff-summary",
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      });
      const res = await fetch(`/api/v1/attendance/reports?${params}`);
      const json = await res.json();
      if (res.ok) setData(json.data ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [tenantId, startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleExportCSV = () => {
    const params = new URLSearchParams({
      tenantId,
      type: "staff-summary",
      ...(startDate && { startDate }),
      ...(endDate && { endDate }),
    });
    window.open(`/api/v1/attendance/reports/export?${params}`, "_blank");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="block w-44 rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="block w-44 rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={handleExportCSV}
            disabled={data.length === 0}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download CSV
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : data.length === 0 ? (
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          No staff attendance data found
        </div>
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="py-3 px-4 text-left font-medium">#</th>
                <th className="py-3 px-4 text-left font-medium">Name</th>
                <th className="py-3 px-4 text-left font-medium">Department</th>
                <th className="py-3 px-4 text-left font-medium">Designation</th>
                <th className="py-3 px-4 text-center font-medium">Total Days</th>
                <th className="py-3 px-4 text-center font-medium">Present</th>
                <th className="py-3 px-4 text-center font-medium">Absent</th>
                <th className="py-3 px-4 text-center font-medium">Late</th>
                <th className="py-3 px-4 text-center font-medium">Attendance %</th>
                <th className="py-3 px-4 text-center font-medium">Flags</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr
                  key={row.staffProfileId}
                  className={`border-b last:border-0 hover:bg-muted/30 ${
                    row.isConsistentlyLate ? "bg-red-50/50" : ""
                  }`}
                >
                  <td className="py-3 px-4 text-muted-foreground">{i + 1}</td>
                  <td className="py-3 px-4 font-medium">{row.name}</td>
                  <td className="py-3 px-4 text-muted-foreground">{row.department}</td>
                  <td className="py-3 px-4 text-muted-foreground">{row.designation}</td>
                  <td className="py-3 px-4 text-center">{row.totalDays}</td>
                  <td className="py-3 px-4 text-center text-emerald-600 font-medium">{row.present}</td>
                  <td className="py-3 px-4 text-center text-red-600 font-medium">{row.absent}</td>
                  <td className="py-3 px-4 text-center text-amber-600 font-medium">{row.late}</td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getPercentageBg(row.percentage)} ${getPercentageColor(row.percentage)}`}
                    >
                      {row.percentage}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {row.isConsistentlyLate && (
                      <span className="inline-flex items-center rounded-full bg-red-100 border border-red-200 px-2 py-0.5 text-xs font-medium text-red-700">
                        Consistently Late
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ========== TAB 5: DEFAULTERS REPORT ==========

function DefaultersTab({
  tenantId,
  classes,
  isAdmin,
}: {
  tenantId: string;
  classes: ClassOption[];
  isAdmin: boolean;
}) {
  const [classId, setClassId] = useState("");
  const [threshold, setThreshold] = useState(75);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<DefaulterRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sendingSms, setSendingSms] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        tenantId,
        type: "defaulters",
        threshold: String(threshold),
        ...(classId && { classId }),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      });
      const res = await fetch(`/api/v1/attendance/reports?${params}`);
      const json = await res.json();
      if (res.ok) {
        setData(json.data ?? []);
        setSelectedIds(new Set());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [tenantId, classId, threshold, startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === data.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(data.map((d) => d.studentId)));
    }
  };

  const handleSendSms = async () => {
    if (selectedIds.size === 0) return;
    setSendingSms(true);
    try {
      // This would call a notification API endpoint in production
      // For now, show an alert with the count
      alert(`SMS alert would be sent to ${selectedIds.size} parent(s) regarding low attendance.`);
    } catch (e) {
      console.error(e);
    } finally {
      setSendingSms(false);
    }
  };

  const handleExportCSV = () => {
    const params = new URLSearchParams({
      tenantId,
      type: "defaulters",
      threshold: String(threshold),
      ...(classId && { classId }),
      ...(startDate && { startDate }),
      ...(endDate && { endDate }),
    });
    window.open(`/api/v1/attendance/reports/export?${params}`, "_blank");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Class</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="block w-48 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Threshold (%)</label>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              min={0}
              max={100}
              className="block w-28 rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="block w-44 rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="block w-44 rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          {isAdmin && (
            <button
              onClick={handleExportCSV}
              disabled={data.length === 0}
              className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Bulk SMS Action Bar */}
      {data.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border bg-red-50 border-red-200 p-3">
          <p className="text-sm text-red-800">
            <span className="font-semibold">{data.length}</span> student(s) below {threshold}% attendance threshold
          </p>
          <div className="flex items-center gap-3">
            <span className="text-sm text-red-700">
              {selectedIds.size} selected
            </span>
            <button
              onClick={handleSendSms}
              disabled={selectedIds.size === 0 || sendingSms}
              className="inline-flex items-center gap-2 rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 disabled:pointer-events-none"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
              {sendingSms ? "Sending..." : "Send SMS Alert"}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : data.length === 0 ? (
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          No defaulters found for the current filters. All students are above {threshold}% attendance.
        </div>
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="py-3 px-4 text-left">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === data.length && data.length > 0}
                    onChange={toggleAll}
                    className="rounded border-gray-300"
                  />
                </th>
                <th className="py-3 px-4 text-left font-medium">Student</th>
                <th className="py-3 px-4 text-left font-medium">Class - Section</th>
                <th className="py-3 px-4 text-center font-medium">Attendance %</th>
                <th className="py-3 px-4 text-center font-medium">Absent Days</th>
                <th className="py-3 px-4 text-left font-medium">Parent Contact</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.studentId} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="py-3 px-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(row.studentId)}
                      onChange={() => toggleSelect(row.studentId)}
                      className="rounded border-gray-300"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium">{row.name}</p>
                    <p className="text-xs text-muted-foreground">{row.admissionNumber}</p>
                  </td>
                  <td className="py-3 px-4 text-muted-foreground">
                    {row.className} - {row.sectionName}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getPercentageBg(row.percentage)} ${getPercentageColor(row.percentage)}`}
                    >
                      {row.percentage}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center text-red-600 font-medium">{row.absentDays}</td>
                  <td className="py-3 px-4">
                    <p className="text-sm">{row.parentName}</p>
                    <p className="text-xs text-muted-foreground">{row.parentPhone}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
