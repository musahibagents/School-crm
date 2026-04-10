"use client";

import { useState, useRef } from "react";

interface SubjectOption {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  classId: string;
  className: string;
  boardType: string;
  maxMarks: number;
}

interface ExamOption {
  id: string;
  name: string;
  examType: string;
}

interface SavedPaper {
  id: string;
  title: string;
  status: string;
  subjectName: string;
  examName: string;
  examType: string;
  createdAt: string;
}

interface Props {
  tenantId: string;
  schoolCode: string;
  schoolName: string;
  assignedSubjects: SubjectOption[];
  exams: ExamOption[];
  savedPapers: SavedPaper[];
}

type Step = 1 | 2 | 3;

const EXAM_TYPES = ["UNIT_TEST", "MIDTERM", "FINAL", "PRACTICE"] as const;
type ExamTypeLocal = (typeof EXAM_TYPES)[number];

const EXAM_TYPE_LABELS: Record<ExamTypeLocal, string> = {
  UNIT_TEST: "Unit Test",
  MIDTERM: "Mid Term",
  FINAL: "Final Exam",
  PRACTICE: "Practice Test",
};

const statusConfig: Record<string, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-gray-100 text-gray-700" },
  SUBMITTED_FOR_REVIEW: { label: "Submitted", className: "bg-blue-100 text-blue-700" },
  APPROVED: { label: "Approved", className: "bg-green-100 text-green-800" },
  REJECTED: { label: "Rejected", className: "bg-red-100 text-red-800" },
};

export default function QuestionPaperClient({
  tenantId,
  schoolCode,
  schoolName,
  assignedSubjects,
  exams,
  savedPapers: initialSavedPapers,
}: Props) {
  const [step, setStep] = useState<Step>(1);
  const [activeTab, setActiveTab] = useState<"generate" | "saved">("generate");

  // Step 1 state
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [examTypeLocal, setExamTypeLocal] = useState<ExamTypeLocal>("UNIT_TEST");
  const [totalMarks, setTotalMarks] = useState(80);
  const [durationMins, setDurationMins] = useState(180);

  // Step 2 state
  const [syllabusTopics, setSyllabusTopics] = useState("");
  const [previousPaperContent, setPreviousPaperContent] = useState("");
  const [difficultyEasy, setDifficultyEasy] = useState(30);
  const [difficultyMedium, setDifficultyMedium] = useState(50);
  const [difficultyHard, setDifficultyHard] = useState(20);
  const [specialInstructions, setSpecialInstructions] = useState("");

  // Step 3 (generation) state
  const [generating, setGenerating] = useState(false);
  const [streamedText, setStreamedText] = useState("");
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Save form
  const [saveExamId, setSaveExamId] = useState("");
  const [paperTitle, setPaperTitle] = useState("");
  const [savedPapers, setSavedPapers] = useState(initialSavedPapers);

  const selectedSubject = assignedSubjects.find((s) => s.subjectId === selectedSubjectId);
  const difficultyTotal = difficultyEasy + difficultyMedium + difficultyHard;

  function updateDifficulty(field: "easy" | "medium" | "hard", value: number) {
    const clamped = Math.max(0, Math.min(100, value));
    if (field === "easy") setDifficultyEasy(clamped);
    if (field === "medium") setDifficultyMedium(clamped);
    if (field === "hard") setDifficultyHard(clamped);
  }

  async function handleGenerate() {
    if (!selectedSubject || generating) return;

    const topics = syllabusTopics
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean);

    if (topics.length === 0) {
      setGenerateError("Please enter at least one syllabus topic");
      return;
    }

    setGenerating(true);
    setStreamedText("");
    setGenerateError(null);
    abortRef.current = new AbortController();

    const input = {
      subjectName: selectedSubject.subjectName,
      className: selectedSubject.className,
      boardType: selectedSubject.boardType,
      examType: examTypeLocal,
      totalMarks,
      durationMinutes: durationMins,
      syllabusTopics: topics,
      previousPapersContent: previousPaperContent || undefined,
      specialInstructions: specialInstructions || undefined,
      difficultyDistribution: {
        easy: difficultyEasy,
        medium: difficultyMedium,
        hard: difficultyHard,
      },
    };

    try {
      const res = await fetch("/api/v1/ai/question-paper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(err || "Failed to generate question paper");
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setStreamedText((prev) => prev + chunk);
      }

      // Auto-fill paper title
      if (!paperTitle) {
        setPaperTitle(
          `${selectedSubject.subjectName} — ${EXAM_TYPE_LABELS[examTypeLocal]} (${new Date().toLocaleDateString("en-IN")})`
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // User cancelled — keep partial content
      } else {
        setGenerateError(err instanceof Error ? err.message : "Generation failed");
      }
    } finally {
      setGenerating(false);
      abortRef.current = null;
    }
  }

  function handleStopGeneration() {
    abortRef.current?.abort();
  }

  async function handleSave(status: "DRAFT" | "SUBMITTED_FOR_REVIEW") {
    if (!selectedSubject || !streamedText || saveStatus === "saving") return;

    if (!saveExamId) {
      setSaveError("Please select an exam to associate this paper with");
      return;
    }

    if (!paperTitle.trim()) {
      setSaveError("Please enter a title for the paper");
      return;
    }

    setSaveStatus("saving");
    setSaveError(null);

    try {
      const res = await fetch("/api/v1/question-papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          subjectId: selectedSubjectId,
          examId: saveExamId,
          title: paperTitle,
          content: streamedText,
          status,
        }),
      });

      const data = await res.json() as {
        success?: boolean;
        questionPaper?: SavedPaper & { subject: { name: string }; exam: { name: string; examType: string } };
        error?: string;
      };

      if (!res.ok) {
        setSaveError((data.error as string) ?? "Failed to save");
        setSaveStatus("error");
      } else {
        setSaveStatus("saved");
        if (data.questionPaper) {
          const newPaper: SavedPaper = {
            id: data.questionPaper.id,
            title: data.questionPaper.title,
            status: data.questionPaper.status,
            subjectName: selectedSubject.subjectName,
            examName: exams.find((e) => e.id === saveExamId)?.name ?? "",
            examType: exams.find((e) => e.id === saveExamId)?.examType ?? "",
            createdAt: new Date().toISOString(),
          };
          setSavedPapers((prev) => [newPaper, ...prev]);
        }
      }
    } catch {
      setSaveError("Network error. Please try again.");
      setSaveStatus("error");
    }
  }

  const canProceedStep1 = selectedSubjectId !== "";
  const canProceedStep2 = syllabusTopics.trim() !== "" && difficultyTotal === 100;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">AI Question Paper Generator</h1>
        <p className="text-sm text-gray-500 mt-1">
          Generate exam-ready question papers using AI
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab("generate")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "generate"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Generate New
        </button>
        <button
          onClick={() => setActiveTab("saved")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "saved"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Saved Papers
          {savedPapers.length > 0 && (
            <span className="ml-1.5 text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">
              {savedPapers.length}
            </span>
          )}
        </button>
      </div>

      {/* Generator */}
      {activeTab === "generate" && (
        <div className="space-y-6">
          {/* Step indicator */}
          <div className="flex items-center gap-2">
            {([1, 2, 3] as Step[]).map((s) => (
              <div key={s} className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (s === 2 && !canProceedStep1) return;
                    if (s === 3 && (!canProceedStep1 || !canProceedStep2)) return;
                    setStep(s);
                  }}
                  className={`w-8 h-8 rounded-full text-sm font-semibold flex items-center justify-center transition-colors ${
                    s === step
                      ? "bg-blue-600 text-white"
                      : s < step
                      ? "bg-green-500 text-white"
                      : "bg-gray-100 text-gray-400"
                  }`}
                >
                  {s < step ? (
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  ) : (
                    s
                  )}
                </button>
                <span className={`text-xs font-medium hidden sm:block ${s === step ? "text-blue-600" : "text-gray-400"}`}>
                  {s === 1 ? "Setup" : s === 2 ? "Context" : "Generate"}
                </span>
                {s < 3 && <div className="w-6 h-px bg-gray-300 mx-1" />}
              </div>
            ))}
          </div>

          {/* Step 1: Setup */}
          {step === 1 && (
            <div className="bg-white rounded-xl border p-6 space-y-5">
              <h2 className="text-base font-semibold text-foreground">Step 1 — Paper Setup</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Subject <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select subject</option>
                  {assignedSubjects.map((s) => (
                    <option key={s.subjectId} value={s.subjectId}>
                      {s.subjectName} — {s.className} ({s.boardType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Exam Type <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {EXAM_TYPES.map((type) => (
                    <button
                      key={type}
                      onClick={() => setExamTypeLocal(type)}
                      className={`px-3 py-2 text-sm rounded-lg border transition-colors ${
                        examTypeLocal === type
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-gray-700 border-gray-300 hover:border-blue-300"
                      }`}
                    >
                      {EXAM_TYPE_LABELS[type]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Total Marks <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={totalMarks}
                    min={10}
                    max={200}
                    step={5}
                    onChange={(e) => setTotalMarks(parseInt(e.target.value) || 80)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Duration (minutes) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={durationMins}
                    min={30}
                    max={360}
                    step={30}
                    onChange={(e) => setDurationMins(parseInt(e.target.value) || 180)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    = {Math.floor(durationMins / 60)}h {durationMins % 60}m
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => setStep(2)}
                  disabled={!canProceedStep1}
                  className="px-6 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-40"
                >
                  Next: Context
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Context */}
          {step === 2 && (
            <div className="bg-white rounded-xl border p-6 space-y-5">
              <h2 className="text-base font-semibold text-foreground">Step 2 — Paper Context</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Syllabus Topics <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={syllabusTopics}
                  onChange={(e) => setSyllabusTopics(e.target.value)}
                  rows={6}
                  placeholder={"Enter one topic per line:\nChapter 1: Motion\nChapter 2: Force and Laws of Motion\nChapter 3: Gravitation"}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
                <p className="text-xs text-gray-400 mt-1">
                  {syllabusTopics.split("\n").filter((t) => t.trim()).length} topics entered
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Previous Paper Content{" "}
                  <span className="text-gray-400 font-normal">(optional — for style reference)</span>
                </label>
                <textarea
                  value={previousPaperContent}
                  onChange={(e) => setPreviousPaperContent(e.target.value)}
                  rows={4}
                  placeholder="Paste text from a previous question paper here to help AI match the style and difficulty..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* Difficulty distribution */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Difficulty Distribution{" "}
                  <span
                    className={`ml-1 text-xs font-normal ${
                      difficultyTotal === 100 ? "text-green-600" : "text-red-500"
                    }`}
                  >
                    Total: {difficultyTotal}% {difficultyTotal !== 100 && "(must be 100%)"}
                  </span>
                </label>
                <div className="space-y-3">
                  {[
                    { label: "Easy", value: difficultyEasy, field: "easy" as const, color: "bg-green-500" },
                    { label: "Medium", value: difficultyMedium, field: "medium" as const, color: "bg-yellow-500" },
                    { label: "Hard", value: difficultyHard, field: "hard" as const, color: "bg-red-500" },
                  ].map(({ label, value, field, color }) => (
                    <div key={field} className="flex items-center gap-4">
                      <span className="text-sm text-gray-600 w-16">{label}</span>
                      <div className="flex-1 relative">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={value}
                          onChange={(e) => updateDifficulty(field, parseInt(e.target.value))}
                          className="w-full"
                        />
                        <div
                          className={`absolute left-0 top-1/2 -translate-y-1/2 h-1.5 ${color} rounded-full pointer-events-none`}
                          style={{ width: `${value}%` }}
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={5}
                          value={value}
                          onChange={(e) => updateDifficulty(field, parseInt(e.target.value) || 0)}
                          className="w-14 border border-gray-300 rounded px-2 py-1 text-sm text-right focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-500">%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Special Instructions{" "}
                  <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <textarea
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  rows={2}
                  placeholder="e.g. Include diagrams, focus on application-based questions, no MCQs in Section A..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <button
                  onClick={() => setStep(1)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(3)}
                  disabled={!canProceedStep2}
                  className="px-6 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-40"
                >
                  Next: Generate
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Generate */}
          {step === 3 && (
            <div className="space-y-5">
              {/* Summary card */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <h2 className="text-sm font-semibold text-blue-900 mb-2">Ready to Generate</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-blue-800">
                  <div>
                    <span className="text-blue-500">Subject:</span>{" "}
                    <span className="font-medium">{selectedSubject?.subjectName}</span>
                  </div>
                  <div>
                    <span className="text-blue-500">Class:</span>{" "}
                    <span className="font-medium">
                      {selectedSubject?.className} ({selectedSubject?.boardType})
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-500">Type:</span>{" "}
                    <span className="font-medium">{EXAM_TYPE_LABELS[examTypeLocal]}</span>
                  </div>
                  <div>
                    <span className="text-blue-500">Marks:</span>{" "}
                    <span className="font-medium">{totalMarks}</span>
                  </div>
                  <div>
                    <span className="text-blue-500">Duration:</span>{" "}
                    <span className="font-medium">
                      {Math.floor(durationMins / 60)}h {durationMins % 60}m
                    </span>
                  </div>
                  <div>
                    <span className="text-blue-500">Topics:</span>{" "}
                    <span className="font-medium">
                      {syllabusTopics.split("\n").filter((t) => t.trim()).length}
                    </span>
                  </div>
                </div>
              </div>

              {/* Generate / Stop buttons */}
              <div className="flex items-center gap-3">
                <button
                  onClick={handleGenerate}
                  disabled={generating || saveStatus === "saved"}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-40 flex items-center gap-2"
                >
                  {generating ? (
                    <>
                      <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Generating...
                    </>
                  ) : streamedText ? (
                    "Regenerate"
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 10V3L4 14h7v7l9-11h-7z"
                        />
                      </svg>
                      Generate Question Paper
                    </>
                  )}
                </button>

                {generating && (
                  <button
                    onClick={handleStopGeneration}
                    className="px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Stop
                  </button>
                )}

                <button
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Back
                </button>
              </div>

              {/* Error */}
              {generateError && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-800">
                  {generateError}
                </div>
              )}

              {/* Streaming output — paper preview */}
              {(streamedText || generating) && (
                <div className="bg-white border rounded-xl overflow-hidden">
                  {/* Paper header */}
                  <div className="border-b bg-gray-50 px-6 py-4 text-center">
                    <h3 className="text-lg font-bold text-foreground">{schoolName}</h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {selectedSubject?.className} — {selectedSubject?.subjectName}
                    </p>
                    <div className="flex items-center justify-center gap-6 mt-2 text-xs text-gray-500">
                      <span>Total Marks: {totalMarks}</span>
                      <span>
                        Duration: {Math.floor(durationMins / 60)}h {durationMins % 60}m
                      </span>
                      <span>Date: ___________</span>
                    </div>
                  </div>

                  {/* Paper content */}
                  <div className="p-6">
                    <pre className="whitespace-pre-wrap text-sm font-mono text-gray-800 leading-relaxed">
                      {streamedText}
                      {generating && (
                        <span className="inline-block w-2 h-4 bg-purple-500 animate-pulse ml-0.5" />
                      )}
                    </pre>
                  </div>
                </div>
              )}

              {/* Save section — only show when content is ready */}
              {streamedText && !generating && (
                <div className="bg-white rounded-xl border p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-foreground">Save Question Paper</h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">Paper Title</label>
                      <input
                        type="text"
                        value={paperTitle}
                        onChange={(e) => setPaperTitle(e.target.value)}
                        placeholder="e.g. Science Unit Test Chapter 1-3"
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">
                        Associate with Exam
                      </label>
                      <select
                        value={saveExamId}
                        onChange={(e) => setSaveExamId(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Select exam</option>
                        {exams.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {saveError && (
                    <p className="text-sm text-red-600">{saveError}</p>
                  )}

                  {saveStatus === "saved" && (
                    <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-2 text-sm text-green-800">
                      Saved successfully!
                    </div>
                  )}

                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      onClick={() => handleSave("DRAFT")}
                      disabled={saveStatus === "saving" || saveStatus === "saved"}
                      className="px-5 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-40"
                    >
                      {saveStatus === "saving" ? "Saving..." : "Save as Draft"}
                    </button>
                    <button
                      onClick={() => handleSave("SUBMITTED_FOR_REVIEW")}
                      disabled={saveStatus === "saving" || saveStatus === "saved"}
                      className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-40"
                    >
                      {saveStatus === "saving" ? "Submitting..." : "Submit for Review"}
                    </button>
                    <p className="text-xs text-gray-400">
                      Submit for Review sends it to admin for approval before printing.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Saved Papers */}
      {activeTab === "saved" && (
        <div className="space-y-3">
          {savedPapers.length === 0 ? (
            <div className="bg-gray-50 border border-dashed border-gray-300 rounded-xl p-12 text-center">
              <p className="text-gray-500 text-sm">No saved question papers yet</p>
              <button
                onClick={() => setActiveTab("generate")}
                className="mt-3 text-sm text-blue-600 hover:underline"
              >
                Generate your first paper
              </button>
            </div>
          ) : (
            savedPapers.map((paper) => {
              const config = statusConfig[paper.status] ?? statusConfig.DRAFT!;
              return (
                <div
                  key={paper.id}
                  className="bg-white rounded-xl border p-5 hover:border-gray-300 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{paper.title}</span>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${config.className}`}
                        >
                          {config.label}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {paper.subjectName} — {paper.examName}
                      </p>
                    </div>
                    <p className="text-xs text-gray-400 shrink-0">
                      {new Date(paper.createdAt).toLocaleDateString("en-IN")}
                    </p>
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
