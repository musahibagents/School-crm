"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface SubjectOption {
  subjectId: string;
  subjectName: string;
  classId: string;
  className: string;
}

interface Session {
  id: string;
  title: string;
  platform: string;
  meetingLink: string;
  meetingId: string | null;
  scheduledAt: string;
  durationMins: number;
  recordingUrl: string | null;
  attendeeIds: string[];
  notes: string | null;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  conductorName: string;
  createdAt: string;
}

interface Student {
  id: string;
  name: string;
  admissionNumber: string;
  uniqueId: string;
}

interface Props {
  tenantId: string;
  schoolCode: string;
  classes: ClassOption[];
  assignedSubjects: SubjectOption[];
  sessions: Session[];
  studentsByClass: Record<string, Student[]>;
  now: string;
}

type Platform = "ZOOM" | "GOOGLE_MEET" | "TEAMS";

const PLATFORM_LABELS: Record<Platform, string> = {
  ZOOM: "Zoom",
  GOOGLE_MEET: "Google Meet",
  TEAMS: "Microsoft Teams",
};

const PLATFORM_ICONS: Record<Platform, string> = {
  ZOOM: "📹",
  GOOGLE_MEET: "🎥",
  TEAMS: "💼",
};

export default function OnlineClassesClient({
  tenantId,
  schoolCode,
  classes,
  assignedSubjects,
  sessions: initialSessions,
  studentsByClass,
  now,
}: Props) {
  const router = useRouter();
  const nowDate = new Date(now);

  const [sessions, setSessions] = useState(initialSessions);
  const [activeTab, setActiveTab] = useState<"upcoming" | "past" | "schedule">("upcoming");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Attendance modal
  const [attendanceModal, setAttendanceModal] = useState<{
    sessionId: string;
    classId: string;
    currentAttendeeIds: string[];
  } | null>(null);
  const [attendanceState, setAttendanceState] = useState<Record<string, boolean>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);

  // Recording edit
  const [editRecording, setEditRecording] = useState<{
    sessionId: string;
    url: string;
  } | null>(null);
  const [savingRecording, setSavingRecording] = useState(false);

  // New session form
  const [form, setForm] = useState({
    classId: "",
    subjectId: "",
    title: "",
    platform: "ZOOM" as Platform,
    meetingLink: "",
    meetingId: "",
    scheduledAt: "",
    durationMins: 60,
    notes: "",
  });

  function updateForm(field: string, value: string | number) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  const filteredSubjects = form.classId
    ? assignedSubjects.filter((s) => s.classId === form.classId)
    : assignedSubjects;

  const upcomingSessions = sessions
    .filter((s) => new Date(s.scheduledAt) >= nowDate)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  const pastSessions = sessions
    .filter((s) => new Date(s.scheduledAt) < nowDate)
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());

  async function handleSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    if (!form.classId || !form.subjectId || !form.title || !form.meetingLink || !form.scheduledAt) {
      setSubmitError("Please fill all required fields");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/v1/online-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          classId: form.classId,
          subjectId: form.subjectId,
          title: form.title,
          platform: form.platform,
          meetingLink: form.meetingLink,
          meetingId: form.meetingId || undefined,
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          durationMins: form.durationMins,
          notes: form.notes || undefined,
        }),
      });

      const data = await res.json() as { success?: boolean; session?: Session; error?: string };

      if (!res.ok) {
        setSubmitError((data.error as string) ?? "Failed to schedule session");
      } else {
        // Optimistic add
        if (data.session) {
          const newSession: Session = {
            ...data.session,
            className: classes.find((c) => c.id === form.classId)?.name ?? "",
            subjectName: assignedSubjects.find((s) => s.subjectId === form.subjectId)?.subjectName ?? "",
            conductorName: "",
          };
          setSessions((prev) => [newSession, ...prev]);
        }
        setForm({
          classId: "",
          subjectId: "",
          title: "",
          platform: "ZOOM",
          meetingLink: "",
          meetingId: "",
          scheduledAt: "",
          durationMins: 60,
          notes: "",
        });
        setActiveTab("upcoming");
        router.refresh();
      }
    } catch {
      setSubmitError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function openAttendanceModal(session: Session) {
    const init: Record<string, boolean> = {};
    const students = studentsByClass[session.classId] ?? [];
    for (const s of students) {
      init[s.uniqueId] = session.attendeeIds.includes(s.uniqueId);
    }
    setAttendanceState(init);
    setAttendanceModal({
      sessionId: session.id,
      classId: session.classId,
      currentAttendeeIds: session.attendeeIds,
    });
  }

  async function saveAttendance() {
    if (!attendanceModal || savingAttendance) return;
    setSavingAttendance(true);

    const attendeeIds = Object.entries(attendanceState)
      .filter(([, checked]) => checked)
      .map(([uid]) => uid);

    try {
      const res = await fetch("/api/v1/online-classes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: attendanceModal.sessionId,
          attendeeIds,
        }),
      });

      if (res.ok) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === attendanceModal.sessionId ? { ...s, attendeeIds } : s
          )
        );
        setAttendanceModal(null);
      }
    } catch {
      // ignore
    } finally {
      setSavingAttendance(false);
    }
  }

  async function saveRecording() {
    if (!editRecording || savingRecording) return;
    setSavingRecording(true);

    try {
      const res = await fetch("/api/v1/online-classes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: editRecording.sessionId,
          recordingUrl: editRecording.url,
        }),
      });

      if (res.ok) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === editRecording.sessionId ? { ...s, recordingUrl: editRecording.url } : s
          )
        );
        setEditRecording(null);
      }
    } catch {
      // ignore
    } finally {
      setSavingRecording(false);
    }
  }

  function formatDateTime(iso: string) {
    const d = new Date(iso);
    return d.toLocaleString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }

  function SessionCard({ session, isPast }: { session: Session; isPast: boolean }) {
    const platform = session.platform as Platform;
    return (
      <div className="bg-white rounded-xl border p-5 hover:border-gray-300 transition-colors">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base font-semibold text-foreground truncate">
                {session.title}
              </span>
              <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full flex items-center gap-1">
                {PLATFORM_ICONS[platform] ?? ""} {PLATFORM_LABELS[platform] ?? platform}
              </span>
            </div>
            <p className="text-sm text-gray-600 mt-1">
              {session.subjectName} — {session.className}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">{formatDateTime(session.scheduledAt)}</p>
            <p className="text-xs text-gray-400">{session.durationMins} minutes</p>
            {session.notes && (
              <p className="text-xs text-gray-500 mt-1 italic">{session.notes}</p>
            )}
          </div>
          <div className="shrink-0 flex flex-col gap-2 items-end">
            <a
              href={session.meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              {isPast ? "View Link" : "Join"}
            </a>
            {isPast && (
              <button
                onClick={() => openAttendanceModal(session)}
                className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Attendance ({session.attendeeIds.length})
              </button>
            )}
            {isPast && (
              <button
                onClick={() =>
                  setEditRecording({ sessionId: session.id, url: session.recordingUrl ?? "" })
                }
                className="px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                {session.recordingUrl ? "Edit Recording" : "+ Recording"}
              </button>
            )}
            {session.recordingUrl && (
              <a
                href={session.recordingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-600 hover:underline"
              >
                Watch Recording
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  const minScheduledAt = new Date();
  minScheduledAt.setMinutes(minScheduledAt.getMinutes() + 10);
  const minScheduledAtStr = minScheduledAt.toISOString().slice(0, 16);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Online Classes</h1>
        <p className="text-sm text-gray-500 mt-1">Schedule and manage virtual class sessions</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {[
          { key: "upcoming", label: `Upcoming (${upcomingSessions.length})` },
          { key: "past", label: `Past (${pastSessions.length})` },
          { key: "schedule", label: "Schedule New" },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as typeof activeTab)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === key
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Upcoming */}
      {activeTab === "upcoming" && (
        <div className="space-y-3">
          {upcomingSessions.length === 0 ? (
            <div className="bg-gray-50 border border-dashed border-gray-300 rounded-xl p-12 text-center">
              <p className="text-gray-500 text-sm">No upcoming online class sessions</p>
              <button
                onClick={() => setActiveTab("schedule")}
                className="mt-2 text-sm text-blue-600 hover:underline"
              >
                Schedule a new session
              </button>
            </div>
          ) : (
            upcomingSessions.map((s) => <SessionCard key={s.id} session={s} isPast={false} />)
          )}
        </div>
      )}

      {/* Past */}
      {activeTab === "past" && (
        <div className="space-y-3">
          {pastSessions.length === 0 ? (
            <div className="bg-gray-50 border border-dashed border-gray-300 rounded-xl p-12 text-center">
              <p className="text-gray-500 text-sm">No past sessions found</p>
            </div>
          ) : (
            pastSessions.map((s) => <SessionCard key={s.id} session={s} isPast={true} />)
          )}
        </div>
      )}

      {/* Schedule New */}
      {activeTab === "schedule" && (
        <div className="bg-white rounded-xl border p-6">
          <h2 className="text-base font-semibold text-foreground mb-5">Schedule New Session</h2>
          <form onSubmit={handleSchedule} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => updateForm("title", e.target.value)}
                placeholder="e.g. Chapter 4 Live Session"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Class <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.classId}
                  onChange={(e) => {
                    updateForm("classId", e.target.value);
                    updateForm("subjectId", "");
                  }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Subject <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.subjectId}
                  onChange={(e) => updateForm("subjectId", e.target.value)}
                  disabled={!form.classId}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                  required
                >
                  <option value="">Select subject</option>
                  {filteredSubjects.map((s) => (
                    <option key={s.subjectId} value={s.subjectId}>
                      {s.subjectName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Platform <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-3">
                {(["ZOOM", "GOOGLE_MEET", "TEAMS"] as Platform[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => updateForm("platform", p)}
                    className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${
                      form.platform === p
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-gray-700 border-gray-300 hover:border-blue-300"
                    }`}
                  >
                    {PLATFORM_ICONS[p]} {PLATFORM_LABELS[p]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Meeting Link <span className="text-red-500">*</span>
              </label>
              <input
                type="url"
                value={form.meetingLink}
                onChange={(e) => updateForm("meetingLink", e.target.value)}
                placeholder="https://zoom.us/j/... or https://meet.google.com/..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Meeting ID <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={form.meetingId}
                onChange={(e) => updateForm("meetingId", e.target.value)}
                placeholder="e.g. 123 456 7890"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date & Time <span className="text-red-500">*</span>
                </label>
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  min={minScheduledAtStr}
                  onChange={(e) => updateForm("scheduledAt", e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Duration (minutes) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  value={form.durationMins}
                  min={5}
                  max={300}
                  step={5}
                  onChange={(e) => updateForm("durationMins", parseInt(e.target.value) || 60)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <textarea
                value={form.notes}
                onChange={(e) => updateForm("notes", e.target.value)}
                rows={2}
                placeholder="Any instructions for students..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            {submitError && (
              <p className="text-sm text-red-600">{submitError}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Scheduling...
                </>
              ) : (
                "Schedule Session"
              )}
            </button>
          </form>
        </div>
      )}

      {/* Attendance Modal */}
      {attendanceModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col">
            <div className="p-5 border-b flex items-center justify-between">
              <h3 className="font-semibold text-foreground">Mark Attendance</h3>
              <button
                onClick={() => setAttendanceModal(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 space-y-2">
              {(studentsByClass[attendanceModal.classId] ?? []).map((student) => (
                <label
                  key={student.uniqueId}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={attendanceState[student.uniqueId] ?? false}
                    onChange={(e) =>
                      setAttendanceState((prev) => ({
                        ...prev,
                        [student.uniqueId]: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <p className="text-sm font-medium text-foreground">{student.name}</p>
                    <p className="text-xs text-gray-400">{student.admissionNumber}</p>
                  </div>
                </label>
              ))}
              {(studentsByClass[attendanceModal.classId] ?? []).length === 0 && (
                <p className="text-sm text-gray-400 text-center py-4">No students found</p>
              )}
            </div>
            <div className="p-4 border-t flex justify-between items-center">
              <p className="text-xs text-gray-500">
                {Object.values(attendanceState).filter(Boolean).length} students present
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setAttendanceModal(null)}
                  className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  onClick={saveAttendance}
                  disabled={savingAttendance}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingAttendance ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recording Modal */}
      {editRecording && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-semibold text-foreground">Add/Edit Recording URL</h3>
            <input
              type="url"
              value={editRecording.url}
              onChange={(e) => setEditRecording({ ...editRecording, url: e.target.value })}
              placeholder="https://... (Supabase Storage URL)"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditRecording(null)}
                className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                onClick={saveRecording}
                disabled={savingRecording}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {savingRecording ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
