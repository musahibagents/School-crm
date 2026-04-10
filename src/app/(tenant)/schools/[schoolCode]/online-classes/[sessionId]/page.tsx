import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import SessionActions from "./_components/SessionActions";

interface Props {
  params: { schoolCode: string; sessionId: string };
}

export default async function OnlineClassSessionPage({ params }: Props) {
  const session = await requireRole(["PROFESSOR", "TENANT_ADMIN"]);
  const { tenantId, id: userId, role } = session.user;

  if (!tenantId) redirect("/login");

  const onlineSession = await prisma.onlineClassSession.findUnique({
    where: { id: params.sessionId },
    include: {
      class: {
        select: {
          id: true,
          name: true,
          numericGrade: true,
          sections: { select: { id: true, name: true } },
        },
      },
      subject: { select: { id: true, name: true, code: true } },
      conductedBy: {
        include: { user: { select: { name: true, email: true } } },
      },
    },
  });

  if (!onlineSession || onlineSession.tenantId !== tenantId) {
    notFound();
  }

  // Professor can only view their own sessions
  if (role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId },
      select: { id: true },
    });
    if (!staffProfile || staffProfile.id !== onlineSession.conductedById) {
      notFound();
    }
  }

  // Fetch students for this class
  const students = await prisma.student.findMany({
    where: {
      classId: onlineSession.classId,
      tenantId,
      isActive: true,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      uniqueId: true,
      admissionNumber: true,
      rollNumber: true,
      section: { select: { id: true, name: true } },
    },
    orderBy: { name: "asc" },
  });

  const now = new Date();
  const endTime = new Date(
    onlineSession.scheduledAt.getTime() + onlineSession.durationMins * 60 * 1000
  );
  const isPast = now > endTime;
  const isLive = now >= onlineSession.scheduledAt && now <= endTime;

  const platformLabel: Record<string, string> = {
    ZOOM: "Zoom",
    GOOGLE_MEET: "Google Meet",
    TEAMS: "Microsoft Teams",
  };

  function formatDateTime(date: Date) {
    return date.toLocaleString("en-IN", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }

  const attendedCount = onlineSession.attendeeIds.length;
  const totalStudents = students.length;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back link + header */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            href={`/schools/${params.schoolCode}/online-classes`}
            className="text-sm text-gray-500 hover:text-gray-700 mb-2 inline-block"
          >
            &larr; Back to Online Classes
          </Link>
          <h1 className="text-2xl font-bold text-foreground">{onlineSession.title}</h1>
          <div className="flex items-center gap-2 mt-1">
            {isLive && <Badge variant="success">Live Now</Badge>}
            {isPast && <Badge variant="secondary">Completed</Badge>}
            {!isPast && !isLive && <Badge variant="info">Scheduled</Badge>}
            <Badge variant="outline">
              {platformLabel[onlineSession.platform] ?? onlineSession.platform}
            </Badge>
          </div>
        </div>
        <div className="flex gap-2">
          <a href={onlineSession.meetingLink} target="_blank" rel="noopener noreferrer">
            <Button>{isLive ? "Join Now" : isPast ? "View Link" : "Join"}</Button>
          </a>
        </div>
      </div>

      {/* Session Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Session Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <DetailRow label="Subject" value={`${onlineSession.subject.name} (${onlineSession.subject.code})`} />
            <DetailRow label="Class" value={onlineSession.class.name} />
            <DetailRow label="Date & Time" value={formatDateTime(onlineSession.scheduledAt)} />
            <DetailRow label="Duration" value={`${onlineSession.durationMins} minutes`} />
            <DetailRow label="Platform" value={platformLabel[onlineSession.platform] ?? onlineSession.platform} />
            <DetailRow label="Conducted By" value={onlineSession.conductedBy.user.name} />
            {onlineSession.meetingId && (
              <DetailRow label="Meeting ID" value={onlineSession.meetingId} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Attendance Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <p className="text-2xl font-bold text-foreground">{totalStudents}</p>
                <p className="text-xs text-gray-500">Total Students</p>
              </div>
              <div className="text-center p-3 bg-green-50 rounded-lg">
                <p className="text-2xl font-bold text-green-600">{attendedCount}</p>
                <p className="text-xs text-gray-500">Attended</p>
              </div>
              <div className="text-center p-3 bg-red-50 rounded-lg">
                <p className="text-2xl font-bold text-red-600">{totalStudents - attendedCount}</p>
                <p className="text-xs text-gray-500">Absent</p>
              </div>
            </div>
            {totalStudents > 0 && (
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-green-500 h-2 rounded-full transition-all"
                  style={{
                    width: `${Math.round((attendedCount / totalStudents) * 100)}%`,
                  }}
                />
              </div>
            )}
            <p className="text-xs text-gray-500 mt-2 text-center">
              {totalStudents > 0
                ? `${Math.round((attendedCount / totalStudents) * 100)}% attendance rate`
                : "No students enrolled in this class"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Notes */}
      {onlineSession.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes / Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{onlineSession.notes}</p>
          </CardContent>
        </Card>
      )}

      {/* Recording */}
      {onlineSession.recordingUrl && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recording</CardTitle>
          </CardHeader>
          <CardContent>
            <a
              href={onlineSession.recordingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-blue-600 hover:underline break-all"
            >
              {onlineSession.recordingUrl}
            </a>
          </CardContent>
        </Card>
      )}

      {/* Session Actions (client component) */}
      <SessionActions
        sessionId={onlineSession.id}
        schoolCode={params.schoolCode}
        isPast={isPast}
        isAdmin={role === "TENANT_ADMIN"}
        currentRecordingUrl={onlineSession.recordingUrl ?? ""}
        currentAttendeeIds={onlineSession.attendeeIds}
        students={students.map((s) => ({
          id: s.id,
          name: s.name,
          uniqueId: s.uniqueId,
          admissionNumber: s.admissionNumber,
          rollNumber: s.rollNumber,
          sectionName: s.section?.name ?? null,
        }))}
      />
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-start">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-foreground text-right max-w-[60%]">{value}</span>
    </div>
  );
}
