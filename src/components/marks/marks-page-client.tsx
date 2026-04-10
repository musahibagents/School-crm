"use client";

import { useState, useTransition } from "react";
import { MarksTrendChart } from "./marks-trend-chart";
import { Download, TrendingUp, FileText } from "lucide-react";

interface Subject {
  id: string;
  name: string;
  code: string;
  maxMarks: number;
  passingMarks: number;
}

interface Exam {
  id: string;
  name: string;
  examType: string;
  startDate: string;
}

interface Mark {
  id: string;
  marksObtained: number;
  maxMarks: number;
  grade: string | null;
  remarks: string | null;
  exam: Exam;
  subject: Subject;
}

interface AcademicYear {
  id: string;
  name: string;
}

interface MarksPageClientProps {
  studentId: string;
  studentName: string;
  className: string;
  allMarks: Mark[];
  academicYears: AcademicYear[];
  currentAcademicYearId: string;
  attendancePct: number | null;
  schoolCode: string;
}

const EXAM_TYPE_LABELS: Record<string, string> = {
  UNIT_TEST: "Unit Test",
  HALF_YEARLY: "Half Yearly",
  ANNUAL: "Annual",
  INTERNAL_ASSESSMENT: "Internal Assessment",
  PRACTICAL: "Practical",
  PROJECT: "Project",
};

function getGradeColor(percentage: number): string {
  if (percentage >= 75) return "text-green-700 bg-green-50";
  if (percentage >= 60) return "text-yellow-700 bg-yellow-50";
  return "text-red-700 bg-red-50";
}

function calculateOverallPercentage(marks: Mark[]): number | null {
  if (marks.length === 0) return null;
  const total = marks.reduce((sum, m) => sum + Number(m.marksObtained), 0);
  const max = marks.reduce((sum, m) => sum + Number(m.maxMarks), 0);
  return max > 0 ? Math.round((total / max) * 100) : null;
}

export function MarksPageClient({
  studentId,
  studentName,
  className,
  allMarks,
  academicYears,
  currentAcademicYearId,
  attendancePct,
  schoolCode,
}: MarksPageClientProps) {
  const [selectedYearId, setSelectedYearId] = useState(currentAcademicYearId);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [downloading, startDownload] = useTransition();
  const [activeTab, setActiveTab] = useState<"table" | "trend">("table");

  // Filter marks by academic year
  const yearMarks = allMarks.filter(
    (m) => {
      // We need to match by academic year — marks come pre-filtered from server
      // Just use all marks since server already filtered by academicYearId if provided
      return true;
    }
  );

  // Get unique exams from marks
  const examsMap = new Map<string, Exam>();
  for (const m of yearMarks) {
    if (!examsMap.has(m.exam.id)) {
      examsMap.set(m.exam.id, m.exam);
    }
  }
  const exams = Array.from(examsMap.values()).sort(
    (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
  );

  // Default to first exam
  const activeExamId = selectedExamId ?? exams[0]?.id ?? null;

  // Marks for selected exam
  const examMarks = yearMarks.filter((m) => m.exam.id === activeExamId);

  const overallPct = calculateOverallPercentage(examMarks);

  // Trend data for chart
  const trendMarks = yearMarks.map((m) => ({
    examName: m.exam.name,
    examType: m.exam.examType,
    subjectName: m.subject.name,
    marksObtained: Number(m.marksObtained),
    maxMarks: Number(m.maxMarks),
    percentage: Number(m.maxMarks) > 0
      ? Math.round((Number(m.marksObtained) / Number(m.maxMarks)) * 100)
      : 0,
  }));

  async function handleDownloadPDF() {
    startDownload(async () => {
      try {
        const params = new URLSearchParams();
        if (selectedYearId) params.set("academicYearId", selectedYearId);
        const res = await fetch(
          `/api/v1/students/${studentId}/marks/pdf?${params}`,
          { method: "GET" }
        );
        if (!res.ok) throw new Error("Failed to generate PDF");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `report-card-${studentName.replace(/\s+/g, "-")}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        alert(err instanceof Error ? err.message : "Failed to download PDF");
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          {academicYears.length > 1 && (
            <select
              value={selectedYearId}
              onChange={(e) => {
                setSelectedYearId(e.target.value);
                setSelectedExamId(null);
              }}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          )}

          {/* Attendance chip */}
          {attendancePct !== null && (
            <span
              className={`px-3 py-1 rounded-full text-xs font-medium ${
                attendancePct >= 75
                  ? "bg-green-100 text-green-700"
                  : attendancePct >= 60
                  ? "bg-yellow-100 text-yellow-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              Attendance: {attendancePct}%
            </span>
          )}
        </div>

        <button
          onClick={handleDownloadPDF}
          disabled={downloading}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          <Download className="h-4 w-4" />
          {downloading ? "Generating..." : "Download Report Card"}
        </button>
      </div>

      {/* Overall grade card */}
      {overallPct !== null && (
        <div
          className={`rounded-xl border p-4 ${getGradeColor(overallPct)}`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium opacity-70 mb-0.5">
                {exams.find((e) => e.id === activeExamId)?.name ?? "Exam"} — Overall
              </p>
              <p className="text-3xl font-bold">{overallPct}%</p>
            </div>
            <div className="text-right">
              <p className="text-xs opacity-70">
                {overallPct >= 75
                  ? "Good standing"
                  : overallPct >= 60
                  ? "Needs improvement"
                  : "Below passing threshold"}
              </p>
              <p className="text-sm font-semibold mt-1">
                {overallPct >= 91
                  ? "A1"
                  : overallPct >= 81
                  ? "A2"
                  : overallPct >= 71
                  ? "B1"
                  : overallPct >= 61
                  ? "B2"
                  : overallPct >= 51
                  ? "C1"
                  : overallPct >= 41
                  ? "C2"
                  : overallPct >= 33
                  ? "D"
                  : "E (Fail)"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Exam tabs */}
      {exams.length > 0 ? (
        <>
          <div className="flex gap-2 flex-wrap border-b border-gray-200 pb-0">
            {exams.map((exam) => (
              <button
                key={exam.id}
                onClick={() => setSelectedExamId(exam.id)}
                className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 -mb-px transition-colors ${
                  activeExamId === exam.id
                    ? "border-blue-600 text-blue-600 bg-white"
                    : "border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300"
                }`}
              >
                {EXAM_TYPE_LABELS[exam.examType] ?? exam.name}
                {exam.name !== (EXAM_TYPE_LABELS[exam.examType] ?? exam.name) && (
                  <span className="ml-1 text-xs text-gray-400">({exam.name})</span>
                )}
              </button>
            ))}
          </div>

          {/* View toggle */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("table")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg transition-colors ${
                activeTab === "table"
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Marks Table
            </button>
            <button
              onClick={() => setActiveTab("trend")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg transition-colors ${
                activeTab === "trend"
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Performance Trend
            </button>
          </div>

          {activeTab === "table" ? (
            examMarks.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Subject</th>
                      <th className="text-right px-4 py-3 font-medium text-gray-600">Max Marks</th>
                      <th className="text-right px-4 py-3 font-medium text-gray-600">Marks Obtained</th>
                      <th className="text-right px-4 py-3 font-medium text-gray-600">%</th>
                      <th className="text-center px-4 py-3 font-medium text-gray-600">Grade</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {examMarks.map((mark) => {
                      const pct =
                        Number(mark.maxMarks) > 0
                          ? Math.round(
                              (Number(mark.marksObtained) / Number(mark.maxMarks)) * 100
                            )
                          : 0;
                      const isPassing = pct >= 33;
                      return (
                        <tr key={mark.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3 font-medium text-gray-900">
                            {mark.subject.name}
                            <span className="ml-1 text-xs text-gray-400">
                              ({mark.subject.code})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right text-gray-600">
                            {Number(mark.maxMarks)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-semibold ${
                              isPassing ? "text-gray-900" : "text-red-600"
                            }`}
                          >
                            {Number(mark.marksObtained)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span
                              className={`text-xs font-medium px-2 py-0.5 rounded-full ${getGradeColor(pct)}`}
                            >
                              {pct}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="font-bold text-gray-700">
                              {mark.grade ?? "—"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs">
                            {mark.remarks ?? "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12 text-gray-400 text-sm">
                No marks found for this exam.
              </div>
            )
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">
                Performance Trend Across All Exams (% Score)
              </h3>
              <MarksTrendChart marks={trendMarks} />
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-16 text-gray-400">
          <FileText className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">No exams or marks published yet.</p>
          <p className="text-xs mt-1 text-gray-300">
            Marks will appear here once results are published by school.
          </p>
        </div>
      )}
    </div>
  );
}
