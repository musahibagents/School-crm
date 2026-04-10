"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Student {
  id: string;
  name: string;
  uniqueId: string;
  admissionNumber: string;
  rollNumber: string | null;
  sectionName: string | null;
}

interface Props {
  sessionId: string;
  schoolCode: string;
  isPast: boolean;
  isAdmin: boolean;
  currentRecordingUrl: string;
  currentAttendeeIds: string[];
  students: Student[];
}

export default function SessionActions({
  sessionId,
  schoolCode,
  isPast,
  isAdmin,
  currentRecordingUrl,
  currentAttendeeIds,
  students,
}: Props) {
  const router = useRouter();

  // Attendance state
  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [attendanceState, setAttendanceState] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of students) {
      init[s.uniqueId] = currentAttendeeIds.includes(s.uniqueId);
    }
    return init;
  });
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [attendanceSearch, setAttendanceSearch] = useState("");

  // Recording state
  const [recordingUrl, setRecordingUrl] = useState(currentRecordingUrl);
  const [savingRecording, setSavingRecording] = useState(false);
  const [recordingSaved, setRecordingSaved] = useState(false);

  // Delete state
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const presentCount = Object.values(attendanceState).filter(Boolean).length;

  const filteredStudents = attendanceSearch.trim()
    ? students.filter(
        (s) =>
          s.name.toLowerCase().includes(attendanceSearch.toLowerCase()) ||
          s.admissionNumber.toLowerCase().includes(attendanceSearch.toLowerCase()) ||
          s.uniqueId.toLowerCase().includes(attendanceSearch.toLowerCase())
      )
    : students;

  async function saveAttendance() {
    setSavingAttendance(true);
    const attendeeIds = Object.entries(attendanceState)
      .filter(([, checked]) => checked)
      .map(([uid]) => uid);

    try {
      const res = await fetch(`/api/v1/online-classes/${sessionId}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendeeIds }),
      });

      if (res.ok) {
        router.refresh();
        setAttendanceOpen(false);
      }
    } catch {
      // silent
    } finally {
      setSavingAttendance(false);
    }
  }

  async function saveRecording() {
    setSavingRecording(true);
    setRecordingSaved(false);

    try {
      const res = await fetch(`/api/v1/online-classes/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordingUrl: recordingUrl.trim() || null }),
      });

      if (res.ok) {
        setRecordingSaved(true);
        router.refresh();
        setTimeout(() => setRecordingSaved(false), 3000);
      }
    } catch {
      // silent
    } finally {
      setSavingRecording(false);
    }
  }

  async function deleteSession() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/online-classes/${sessionId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        router.push(`/schools/${schoolCode}/online-classes`);
        router.refresh();
      }
    } catch {
      // silent
    } finally {
      setDeleting(false);
    }
  }

  function selectAll() {
    const newState: Record<string, boolean> = {};
    for (const s of students) {
      newState[s.uniqueId] = true;
    }
    setAttendanceState(newState);
  }

  function deselectAll() {
    const newState: Record<string, boolean> = {};
    for (const s of students) {
      newState[s.uniqueId] = false;
    }
    setAttendanceState(newState);
  }

  return (
    <div className="space-y-6">
      {/* Mark Attendance */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-base">Attendance</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAttendanceOpen(!attendanceOpen)}
          >
            {attendanceOpen ? "Close" : "Mark Attendance"}
          </Button>
        </CardHeader>

        {attendanceOpen && (
          <CardContent className="space-y-4">
            {/* Search + bulk actions */}
            <div className="flex items-center gap-3">
              <Input
                placeholder="Search students..."
                value={attendanceSearch}
                onChange={(e) => setAttendanceSearch(e.target.value)}
                className="max-w-xs"
              />
              <Button variant="outline" size="sm" onClick={selectAll}>
                Select All
              </Button>
              <Button variant="outline" size="sm" onClick={deselectAll}>
                Deselect All
              </Button>
            </div>

            <p className="text-xs text-gray-500">
              {presentCount} of {students.length} students marked as present
            </p>

            {/* Student list */}
            <div className="max-h-[400px] overflow-y-auto border rounded-lg divide-y">
              {filteredStudents.map((student) => (
                <label
                  key={student.uniqueId}
                  className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer"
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
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{student.name}</p>
                    <p className="text-xs text-gray-400">
                      {student.admissionNumber}
                      {student.rollNumber ? ` | Roll: ${student.rollNumber}` : ""}
                      {student.sectionName ? ` | Sec: ${student.sectionName}` : ""}
                    </p>
                  </div>
                  {attendanceState[student.uniqueId] ? (
                    <Badge variant="success">Present</Badge>
                  ) : (
                    <Badge variant="secondary">Absent</Badge>
                  )}
                </label>
              ))}
              {filteredStudents.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">
                  {attendanceSearch ? "No matching students" : "No students in this class"}
                </p>
              )}
            </div>

            {/* Save */}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAttendanceOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveAttendance} disabled={savingAttendance}>
                {savingAttendance ? "Saving..." : `Save Attendance (${presentCount} present)`}
              </Button>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Recording URL */}
      {isPast && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recording URL</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-3">
              <Input
                type="url"
                value={recordingUrl}
                onChange={(e) => setRecordingUrl(e.target.value)}
                placeholder="https://... (paste recording URL)"
                className="flex-1"
              />
              <Button onClick={saveRecording} disabled={savingRecording}>
                {savingRecording ? "Saving..." : "Save"}
              </Button>
            </div>
            {recordingSaved && (
              <p className="text-sm text-green-600">Recording URL saved successfully.</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Admin: Delete session */}
      {isAdmin && (
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="text-base text-red-700">Danger Zone</CardTitle>
          </CardHeader>
          <CardContent>
            {!confirmDelete ? (
              <Button
                variant="destructive"
                onClick={() => setConfirmDelete(true)}
              >
                Delete Session
              </Button>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-red-700">
                  Are you sure you want to delete this session? This action cannot be undone.
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    onClick={deleteSession}
                    disabled={deleting}
                  >
                    {deleting ? "Deleting..." : "Yes, Delete"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
