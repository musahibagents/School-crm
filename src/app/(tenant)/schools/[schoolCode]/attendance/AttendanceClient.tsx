"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  GraduationCap,
  LayoutGrid,
  CheckCircle2,
  Users,
  UserCheck,
  UserX,
  Clock,
  Loader2,
  MessageSquare,
  ClipboardCheck,
} from "lucide-react";

type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE";

interface Student {
  id: string;
  name: string;
  admissionNumber: string;
  uniqueId: string;
  rollNumber: string | null;
  photoUrl: string | null;
  attendance: {
    id: string;
    status: string;
    smsNotified: boolean;
  } | null;
}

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

interface PeriodSubject {
  periodNumber: number;
  subjectId: string;
  subjectName: string;
  classId: string;
}

interface Props {
  tenantId: string;
  schoolCode: string;
  classes: ClassOption[];
  initialStudents: Student[];
  initialDate: string;
  initialClassId: string;
  initialSectionId: string;
  isFinalized: boolean;
  periodSubjects: PeriodSubject[];
}

export default function AttendanceClient({
  tenantId,
  schoolCode,
  classes,
  initialStudents,
  initialDate,
  initialClassId,
  initialSectionId,
  isFinalized: initialFinalized,
  periodSubjects,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [date, setDate] = useState(initialDate);
  const [classId, setClassId] = useState(initialClassId);
  const [sectionId, setSectionId] = useState(initialSectionId);

  // Period-wise attendance mode
  const [attendanceMode, setAttendanceMode] = useState<"daily" | "period">("daily");
  const [selectedPeriod, setSelectedPeriod] = useState<string>("");

  // Filter period subjects for the selected class
  const availablePeriods = periodSubjects
    .filter((ps) => ps.classId === classId)
    .sort((a, b) => a.periodNumber - b.periodNumber);

  // Parse selected period info
  const selectedPeriodInfo = selectedPeriod
    ? availablePeriods.find((p) => `${p.periodNumber}-${p.subjectId}` === selectedPeriod)
    : null;

  // Local attendance state (only used before finalization)
  const [localStatus, setLocalStatus] = useState<Record<string, AttendanceStatus>>(() => {
    const map: Record<string, AttendanceStatus> = {};
    for (const s of initialStudents) {
      if (s.attendance) {
        const st = s.attendance.status;
        if (st === "PRESENT" || st === "ABSENT" || st === "LATE") {
          map[s.id] = st;
        }
      }
    }
    return map;
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    success?: boolean;
    error?: string;
    smsCount?: number;
  } | null>(null);

  const isFinalized = initialFinalized;
  const selectedClass = classes.find((c) => c.id === classId);
  const availableSections = selectedClass?.sections ?? [];

  function handleNavigate(newDate: string, newClassId: string, newSectionId: string) {
    startTransition(() => {
      const params = new URLSearchParams();
      if (newDate) params.set("date", newDate);
      if (newClassId) params.set("classId", newClassId);
      if (newSectionId) params.set("sectionId", newSectionId);
      router.push(`/schools/${schoolCode}/attendance?${params.toString()}`);
    });
  }

  function toggleStatus(studentId: string) {
    if (isFinalized) return;
    setLocalStatus((prev) => {
      const current = prev[studentId] ?? "PRESENT";
      const cycle: AttendanceStatus[] = ["PRESENT", "ABSENT", "LATE"];
      const nextIndex = (cycle.indexOf(current) + 1) % cycle.length;
      return { ...prev, [studentId]: cycle[nextIndex]! };
    });
  }

  function markAllPresent() {
    if (isFinalized) return;
    const newMap: Record<string, AttendanceStatus> = {};
    for (const s of initialStudents) {
      newMap[s.id] = "PRESENT";
    }
    setLocalStatus(newMap);
  }

  async function handleFinalize() {
    if (isFinalized || submitting || initialStudents.length === 0) return;

    // Ensure every student has a status
    const attendances = initialStudents.map((s) => ({
      studentId: s.id,
      status: localStatus[s.id] ?? "PRESENT",
    }));

    setSubmitting(true);
    setSubmitResult(null);

    try {
      const res = await fetch("/api/v1/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          classId,
          sectionId: sectionId || undefined,
          date,
          attendances,
          ...(attendanceMode === "period" && selectedPeriodInfo
            ? {
                periodNumber: selectedPeriodInfo.periodNumber,
                subjectId: selectedPeriodInfo.subjectId,
              }
            : {}),
        }),
      });

      const data = await res.json() as { success?: boolean; created?: number; smsCount?: number; error?: string };

      if (!res.ok) {
        setSubmitResult({ error: (data.error as string) ?? "Failed to save attendance" });
      } else {
        setSubmitResult({
          success: true,
          smsCount: data.smsCount,
        });
        // Refresh to show finalized view
        router.refresh();
      }
    } catch (err) {
      setSubmitResult({ error: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  const statusConfig: Record<AttendanceStatus, { label: string; bg: string; border: string; text: string; badge: string; dot: string }> = {
    PRESENT: {
      label: "Present",
      bg: "bg-green-50",
      border: "border-green-300",
      text: "text-green-700",
      badge: "bg-green-100 text-green-800",
      dot: "bg-green-500",
    },
    ABSENT: {
      label: "Absent",
      bg: "bg-red-50",
      border: "border-red-300",
      text: "text-red-700",
      badge: "bg-red-100 text-red-800",
      dot: "bg-red-500",
    },
    LATE: {
      label: "Late",
      bg: "bg-amber-50",
      border: "border-amber-300",
      text: "text-amber-700",
      badge: "bg-amber-100 text-amber-800",
      dot: "bg-amber-500",
    },
  };

  function getInitials(name: string) {
    return name
      .split(" ")
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase() ?? "")
      .join("");
  }

  const presentCount = initialStudents.filter((s) => {
    const st = isFinalized ? (s.attendance?.status as AttendanceStatus) : localStatus[s.id];
    return st === "PRESENT";
  }).length;
  const absentCount = initialStudents.filter((s) => {
    const st = isFinalized ? (s.attendance?.status as AttendanceStatus) : localStatus[s.id];
    return st === "ABSENT";
  }).length;
  const lateCount = initialStudents.filter((s) => {
    const st = isFinalized ? (s.attendance?.status as AttendanceStatus) : localStatus[s.id];
    return st === "LATE";
  }).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Filter Bar */}
      <div className="bg-white rounded-lg border border-border shadow-sm p-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {/* Date picker */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-2">
              <CalendarDays className="w-4 h-4 text-muted-foreground" />
              Date
            </label>
            <input
              type="date"
              value={date}
              max={new Date().toISOString().split("T")[0]}
              onChange={(e) => {
                setDate(e.target.value);
                if (classId) handleNavigate(e.target.value, classId, sectionId);
              }}
              className="w-full border border-border rounded-lg px-3 py-2 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
            />
          </div>

          {/* Class selector */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-2">
              <GraduationCap className="w-4 h-4 text-muted-foreground" />
              Class
            </label>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId("");
                handleNavigate(date, e.target.value, "");
              }}
              className="w-full border border-border rounded-lg px-3 py-2 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
            >
              <option value="">Select class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Section selector */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-2">
              <LayoutGrid className="w-4 h-4 text-muted-foreground" />
              Section
            </label>
            <select
              value={sectionId}
              onChange={(e) => {
                setSectionId(e.target.value);
                handleNavigate(date, classId, e.target.value);
              }}
              disabled={!classId || availableSections.length === 0}
              className="w-full border border-border rounded-lg px-3 py-2 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="">All sections</option>
              {availableSections.map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Attendance Mode Toggle + Period Selector */}
      {classId && (
        <div className="bg-white rounded-lg border border-border shadow-sm p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
              <button
                onClick={() => {
                  setAttendanceMode("daily");
                  setSelectedPeriod("");
                }}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  attendanceMode === "daily"
                    ? "bg-white text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Daily Attendance
              </button>
              <button
                onClick={() => setAttendanceMode("period")}
                disabled={availablePeriods.length === 0}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                  attendanceMode === "period"
                    ? "bg-white text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Period-wise Attendance
              </button>
            </div>

            {attendanceMode === "period" && (
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-foreground">Period:</label>
                <select
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  className="border border-border rounded-lg px-3 py-1.5 text-sm text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                >
                  <option value="">Select period</option>
                  {availablePeriods.map((p) => (
                    <option key={`${p.periodNumber}-${p.subjectId}`} value={`${p.periodNumber}-${p.subjectId}`}>
                      Period {p.periodNumber} - {p.subjectName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {attendanceMode === "period" && availablePeriods.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No timetable periods found for this class. Set up the timetable first.
              </p>
            )}
          </div>
        </div>
      )}

      {/* No class selected */}
      {!classId && (
        <div className="bg-white rounded-lg border border-border shadow-sm p-12 text-center">
          <Users className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">
            Select a class and date to view the attendance sheet
          </p>
        </div>
      )}

      {/* Attendance sheet */}
      {classId && (
        <>
          {/* Summary Stats Bar */}
          {initialStudents.length > 0 && (
            <div className="grid grid-cols-4 gap-4">
              <div className="bg-white rounded-lg border border-border shadow-sm p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Users className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{initialStudents.length}</p>
                    <p className="text-xs text-muted-foreground">Total</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-lg border border-border shadow-sm p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-green-100">
                    <UserCheck className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-green-700">{presentCount}</p>
                    <p className="text-xs text-muted-foreground">Present</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-lg border border-border shadow-sm p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-red-100">
                    <UserX className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-700">{absentCount}</p>
                    <p className="text-xs text-muted-foreground">Absent</p>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-lg border border-border shadow-sm p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-100">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-amber-700">{lateCount}</p>
                    <p className="text-xs text-muted-foreground">Late</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Actions bar */}
          {!isFinalized && initialStudents.length > 0 && (
            <div className="bg-white rounded-lg border border-border shadow-sm p-4 flex items-center justify-between flex-wrap gap-3">
              <p className="text-sm text-muted-foreground">
                Click on a student card to cycle through: Present, Absent, Late
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={markAllPresent}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 transition-colors disabled:opacity-50"
                >
                  <UserCheck className="w-4 h-4" />
                  Mark All Present
                </button>
                <button
                  onClick={handleFinalize}
                  disabled={submitting || initialStudents.length === 0 || (attendanceMode === "period" && !selectedPeriodInfo)}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <ClipboardCheck className="w-4 h-4" />
                      Finalize Attendance
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Finalized badge */}
          {isFinalized && (
            <div className="bg-white rounded-lg border border-border shadow-sm p-4">
              <div className="flex items-center gap-2 text-green-700">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-sm font-medium">
                  Attendance finalized for this date
                </span>
              </div>
            </div>
          )}

          {/* Submit result */}
          {submitResult && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm ${
                submitResult.success
                  ? "bg-green-50 text-green-800 border-green-200"
                  : "bg-red-50 text-red-800 border-red-200"
              }`}
            >
              {submitResult.success
                ? `Attendance saved successfully! ${submitResult.smsCount ? `${submitResult.smsCount} absent notification SMS sent.` : ""}`
                : submitResult.error}
            </div>
          )}

          {/* No students */}
          {initialStudents.length === 0 && (
            <div className="bg-white rounded-lg border border-border shadow-sm p-12 text-center">
              <Users className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground text-sm">
                No active students found in this class/section
              </p>
            </div>
          )}

          {/* Student grid */}
          {initialStudents.length > 0 && (
            <div className="bg-white rounded-lg border border-border shadow-sm p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {initialStudents.map((student) => {
                  const currentStatus: AttendanceStatus = isFinalized
                    ? ((student.attendance?.status as AttendanceStatus) ?? "PRESENT")
                    : (localStatus[student.id] ?? "PRESENT");
                  const config = statusConfig[currentStatus];

                  return (
                    <button
                      key={student.id}
                      onClick={() => toggleStatus(student.id)}
                      disabled={isFinalized}
                      className={`
                        relative p-3 rounded-lg border-2 text-left transition-all
                        ${config.bg} ${config.border}
                        ${isFinalized ? "cursor-default" : "hover:shadow-md active:scale-[0.98] cursor-pointer"}
                      `}
                    >
                      {/* Photo / Avatar */}
                      <div className="flex justify-center mb-2">
                        {student.photoUrl ? (
                          <img
                            src={student.photoUrl}
                            alt={student.name}
                            className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm"
                          />
                        ) : (
                          <div
                            className={`w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold ${config.badge}`}
                          >
                            {getInitials(student.name)}
                          </div>
                        )}
                      </div>

                      {/* Name */}
                      <p className="text-xs font-semibold text-foreground text-center truncate">
                        {student.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground text-center mt-0.5">
                        #{student.admissionNumber}
                      </p>
                      {student.rollNumber && (
                        <p className="text-[10px] text-muted-foreground/70 text-center">
                          Roll {student.rollNumber}
                        </p>
                      )}

                      {/* Status badge */}
                      <div className="mt-2 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${config.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
                          {config.label}
                        </span>
                      </div>

                      {/* SMS notified indicator */}
                      {isFinalized && student.attendance?.smsNotified && currentStatus === "ABSENT" && (
                        <div className="absolute top-1.5 right-1.5">
                          <span className="inline-flex items-center gap-0.5 text-[9px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-medium">
                            <MessageSquare className="w-2.5 h-2.5" />
                            SMS
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Loading overlay */}
      {isPending && (
        <div className="fixed inset-0 bg-black/10 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg border border-border shadow-sm p-6 flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
            <span className="text-sm font-medium text-foreground">Loading...</span>
          </div>
        </div>
      )}
    </div>
  );
}
