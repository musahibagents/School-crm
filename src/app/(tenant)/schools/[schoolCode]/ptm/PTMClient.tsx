"use client";

import { useState } from "react";

type PTMStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
type MeetingStatus = "CONFIRMED" | "ATTENDED" | "NO_SHOW" | "RESCHEDULED";

interface Meeting {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  guardianUserId: string;
  guardianName: string;
  slotTime: string;
  durationMinutes: number;
  status: MeetingStatus;
  notes: string | null;
}

interface PTMSession {
  id: string;
  title: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  venue: string | null;
  status: PTMStatus;
  notes: string | null;
  classId: string;
  className: string;
  organizerId: string;
  meetings: Meeting[];
}

interface Props {
  tenantId: string;
  schoolCode: string;
  staffProfileId: string | null;
  now: string;
  sessions: PTMSession[];
}

const ptmStatusConfig: Record<PTMStatus, { label: string; className: string }> = {
  SCHEDULED: { label: "Scheduled", className: "bg-blue-100 text-blue-800" },
  IN_PROGRESS: { label: "In Progress", className: "bg-green-100 text-green-800" },
  COMPLETED: { label: "Completed", className: "bg-gray-100 text-gray-600" },
  CANCELLED: { label: "Cancelled", className: "bg-red-100 text-red-800" },
};

const meetingStatusConfig: Record<MeetingStatus, { label: string; dot: string }> = {
  CONFIRMED: { label: "Confirmed", dot: "bg-blue-400" },
  ATTENDED: { label: "Attended", dot: "bg-green-500" },
  NO_SHOW: { label: "No Show", dot: "bg-red-400" },
  RESCHEDULED: { label: "Rescheduled", dot: "bg-yellow-400" },
};

// Generate 30-min slots between startTime and endTime
function generateSlots(startTime: string, endTime: string): string[] {
  const slots: string[] = [];
  const [startH = 8, startM = 0] = startTime.split(":").map(Number);
  const [endH = 16, endM = 0] = endTime.split(":").map(Number);

  let h = startH;
  let m = startM;

  while (h * 60 + m < endH * 60 + endM) {
    const hStr = String(h).padStart(2, "0");
    const mStr = String(m).padStart(2, "0");
    slots.push(`${hStr}:${mStr}`);
    m += 30;
    if (m >= 60) {
      m -= 60;
      h += 1;
    }
  }

  return slots;
}

function formatTime12h(time: string) {
  const [h = 0, m = 0] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  const mStr = String(m).padStart(2, "0");
  return `${h12}:${mStr} ${period}`;
}

export default function PTMClient({
  tenantId,
  schoolCode,
  staffProfileId,
  now,
  sessions,
}: Props) {
  const nowDate = new Date(now);
  const [expandedSession, setExpandedSession] = useState<string | null>(
    sessions.length > 0 ? sessions[0]!.id : null
  );

  const upcomingSessions = sessions.filter(
    (s) =>
      s.status !== "CANCELLED" &&
      s.status !== "COMPLETED" &&
      new Date(s.scheduledDate) >= new Date(nowDate.toISOString().split("T")[0]!)
  );

  const pastSessions = sessions.filter(
    (s) =>
      s.status === "COMPLETED" ||
      new Date(s.scheduledDate) < new Date(nowDate.toISOString().split("T")[0]!)
  );

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  function SessionView({ session }: { session: PTMSession }) {
    const slots = generateSlots(session.startTime, session.endTime);
    const bookedSlotMap = new Map(session.meetings.map((m) => [m.slotTime, m]));

    const totalBooked = session.meetings.length;
    const totalSlots = slots.length;
    const attended = session.meetings.filter((m) => m.status === "ATTENDED").length;
    const noShow = session.meetings.filter((m) => m.status === "NO_SHOW").length;

    return (
      <div className="space-y-5">
        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-gray-50 rounded-lg p-3 text-center">
            <p className="text-lg font-bold text-foreground">{totalSlots}</p>
            <p className="text-xs text-gray-500">Total Slots</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-3 text-center">
            <p className="text-lg font-bold text-blue-700">{totalBooked}</p>
            <p className="text-xs text-blue-500">Booked</p>
          </div>
          <div className="bg-green-50 rounded-lg p-3 text-center">
            <p className="text-lg font-bold text-green-700">{attended}</p>
            <p className="text-xs text-green-500">Attended</p>
          </div>
          <div className="bg-red-50 rounded-lg p-3 text-center">
            <p className="text-lg font-bold text-red-700">{noShow}</p>
            <p className="text-xs text-red-500">No Show</p>
          </div>
        </div>

        {/* Slot grid */}
        <div>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            30-Minute Slots — {formatTime12h(session.startTime)} to {formatTime12h(session.endTime)}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {slots.map((slot) => {
              const meeting = bookedSlotMap.get(slot);
              const isBooked = !!meeting;
              const meetingConfig = meeting ? meetingStatusConfig[meeting.status] : null;

              return (
                <div
                  key={slot}
                  className={`rounded-lg border p-3 ${
                    isBooked
                      ? "bg-blue-50 border-blue-200"
                      : "bg-white border-gray-200"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-mono font-medium text-gray-700">
                      {formatTime12h(slot)}
                    </span>
                    {meetingConfig && (
                      <div
                        className={`w-2 h-2 rounded-full ${meetingConfig.dot}`}
                        title={meetingConfig.label}
                      />
                    )}
                  </div>

                  {isBooked && meeting ? (
                    <div>
                      <p className="text-xs font-medium text-gray-800 truncate">
                        {meeting.studentName}
                      </p>
                      <p className="text-[10px] text-gray-500">
                        P: {meeting.guardianName}
                      </p>
                      {meeting.notes && (
                        <p className="text-[10px] text-gray-400 italic mt-0.5 line-clamp-1">
                          {meeting.notes}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-300">Available</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Meetings list */}
        {session.meetings.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Booked Appointments</h3>
            <div className="space-y-2">
              {session.meetings
                .sort((a, b) => a.slotTime.localeCompare(b.slotTime))
                .map((meeting) => {
                  const config = meetingStatusConfig[meeting.status];
                  return (
                    <div
                      key={meeting.id}
                      className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg border"
                    >
                      <div className={`w-2 h-2 rounded-full shrink-0 ${config.dot}`} />
                      <div className="w-16 text-xs font-mono font-medium text-gray-700 shrink-0">
                        {formatTime12h(meeting.slotTime)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {meeting.studentName}
                          <span className="text-gray-400 ml-1 text-xs">
                            #{meeting.admissionNumber}
                          </span>
                        </p>
                        <p className="text-xs text-gray-500">Parent: {meeting.guardianName}</p>
                        {meeting.notes && (
                          <p className="text-xs text-gray-400 italic">{meeting.notes}</p>
                        )}
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                          meeting.status === "ATTENDED"
                            ? "bg-green-100 text-green-700"
                            : meeting.status === "NO_SHOW"
                            ? "bg-red-100 text-red-700"
                            : meeting.status === "RESCHEDULED"
                            ? "bg-yellow-100 text-yellow-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {config.label}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Parent-Teacher Meetings</h1>
        <p className="text-sm text-gray-500 mt-1">
          View scheduled PTM sessions and booked slots
        </p>
      </div>

      {sessions.length === 0 ? (
        <div className="bg-gray-50 border border-dashed border-gray-300 rounded-xl p-16 text-center">
          <p className="text-gray-500 text-sm">No PTM sessions scheduled yet</p>
          <p className="text-xs text-gray-400 mt-1">
            PTM sessions are created by the admin. Check back later.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Upcoming sessions */}
          {upcomingSessions.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                Upcoming Sessions
              </h2>
              <div className="space-y-4">
                {upcomingSessions.map((session) => {
                  const config = ptmStatusConfig[session.status];
                  const isExpanded = expandedSession === session.id;

                  return (
                    <div key={session.id} className="bg-white rounded-xl border overflow-hidden">
                      {/* Session header */}
                      <button
                        onClick={() =>
                          setExpandedSession(isExpanded ? null : session.id)
                        }
                        className="w-full text-left p-5 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-foreground">{session.title}</span>
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${config.className}`}
                              >
                                {config.label}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600 mt-1">{session.className}</p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {formatDate(session.scheduledDate)} · {formatTime12h(session.startTime)} – {formatTime12h(session.endTime)}
                              {session.venue && ` · ${session.venue}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-gray-400">
                              {session.meetings.length} booked
                            </span>
                            <svg
                              className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 9l-7 7-7-7"
                              />
                            </svg>
                          </div>
                        </div>
                      </button>

                      {/* Expanded view */}
                      {isExpanded && (
                        <div className="border-t p-5">
                          <SessionView session={session} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Past sessions */}
          {pastSessions.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                Past Sessions
              </h2>
              <div className="space-y-4">
                {pastSessions.map((session) => {
                  const config = ptmStatusConfig[session.status];
                  const isExpanded = expandedSession === session.id;

                  return (
                    <div
                      key={session.id}
                      className="bg-white rounded-xl border overflow-hidden opacity-70 hover:opacity-100 transition-opacity"
                    >
                      <button
                        onClick={() =>
                          setExpandedSession(isExpanded ? null : session.id)
                        }
                        className="w-full text-left p-5 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-gray-700">{session.title}</span>
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${config.className}`}
                              >
                                {config.label}
                              </span>
                            </div>
                            <p className="text-xs text-gray-400 mt-1">
                              {session.className} · {formatDate(session.scheduledDate)}
                            </p>
                          </div>
                          <svg
                            className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </svg>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="border-t p-5">
                          <SessionView session={session} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
