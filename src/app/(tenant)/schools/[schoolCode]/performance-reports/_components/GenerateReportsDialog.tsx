"use client";

import { useState } from "react";

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface GenerateReportsDialogProps {
  tenantId: string;
  classes: ClassOption[];
  onComplete: () => void;
}

export default function GenerateReportsDialog({
  tenantId,
  classes,
  onComplete,
}: GenerateReportsDialogProps) {
  const [open, setOpen] = useState(false);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [period, setPeriod] = useState<"WEEKLY" | "MONTHLY">("WEEKLY");
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState<{ generated: number; failed: number; total: number } | null>(null);
  const [error, setError] = useState("");

  const sections = classes.find((c) => c.id === classId)?.sections ?? [];
  const selectedClassName = classes.find((c) => c.id === classId)?.name ?? "";

  const handleGenerate = async () => {
    if (!classId) return;

    setGenerating(true);
    setProgress(`Generating ${period.toLowerCase()} reports for ${selectedClassName}${sectionId ? ` - ${sections.find((s) => s.id === sectionId)?.name}` : " (all sections)"}...`);
    setResult(null);
    setError("");

    try {
      const res = await fetch("/api/v1/performance-reports/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          classId,
          sectionId: sectionId || undefined,
          period,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Generation failed");
        return;
      }

      setResult({
        generated: data.generated,
        failed: data.failed,
        total: data.total,
      });
      setProgress("");

      // Refresh parent list
      onComplete();
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const handleClose = () => {
    if (generating) return;
    setOpen(false);
    setClassId("");
    setSectionId("");
    setPeriod("WEEKLY");
    setResult(null);
    setError("");
    setProgress("");
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
          />
        </svg>
        Generate Reports
      </button>

      {/* Modal Overlay */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={handleClose}
          />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6">
            <h2 className="text-lg font-semibold text-foreground mb-1">
              Generate AI Performance Reports
            </h2>
            <p className="text-sm text-gray-500 mb-6">
              Generate personalized performance reports for students using AI analysis of their marks and attendance.
            </p>

            <div className="space-y-4">
              {/* Class Select */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Class <span className="text-red-500">*</span>
                </label>
                <select
                  value={classId}
                  onChange={(e) => {
                    setClassId(e.target.value);
                    setSectionId("");
                  }}
                  disabled={generating}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  <option value="">Select class...</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Section Select */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Section <span className="text-gray-400 text-xs font-normal">(optional - all sections if empty)</span>
                </label>
                <select
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                  disabled={generating || !classId}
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

              {/* Period Select */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Report Period
                </label>
                <div className="flex gap-3">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="period"
                      value="WEEKLY"
                      checked={period === "WEEKLY"}
                      onChange={() => setPeriod("WEEKLY")}
                      disabled={generating}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">Weekly</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="period"
                      value="MONTHLY"
                      checked={period === "MONTHLY"}
                      onChange={() => setPeriod("MONTHLY")}
                      disabled={generating}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">Monthly</span>
                  </label>
                </div>
              </div>

              {/* Progress / Result / Error */}
              {progress && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                    <p className="text-sm text-blue-700">{progress}</p>
                  </div>
                  <p className="text-xs text-blue-500 mt-1">
                    This may take a few minutes for large classes. Please do not close this dialog.
                  </p>
                </div>
              )}

              {result && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <p className="text-sm font-medium text-green-700">
                    Reports generated successfully
                  </p>
                  <p className="text-xs text-green-600 mt-1">
                    {result.generated} of {result.total} reports generated.
                    {result.failed > 0 && ` ${result.failed} failed.`}
                  </p>
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={handleClose}
                disabled={generating}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50"
              >
                {result ? "Close" : "Cancel"}
              </button>
              {!result && (
                <button
                  onClick={handleGenerate}
                  disabled={!classId || generating}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {generating ? "Generating..." : "Generate"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
