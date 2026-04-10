import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface Props {
  params: { schoolCode: string };
}

export default async function OnlineClassesPage({ params }: Props) {
  const session = await requireRole(["PROFESSOR", "TENANT_ADMIN"]);
  const { tenantId, id: userId, role } = session.user;

  if (!tenantId) redirect("/login");

  // Get staff profile for professor filtering
  let staffProfileId: string | undefined;
  if (role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId },
      select: { id: true },
    });
    staffProfileId = staffProfile?.id;
  }

  // Fetch sessions
  const now = new Date();
  const sessions = await prisma.onlineClassSession.findMany({
    where: {
      tenantId,
      ...(role === "PROFESSOR" && staffProfileId
        ? { conductedById: staffProfileId }
        : {}),
    },
    include: {
      class: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true, code: true } },
      conductedBy: {
        include: { user: { select: { name: true } } },
      },
    },
    orderBy: { scheduledAt: "desc" },
  });

  const upcomingSessions = sessions
    .filter((s) => s.scheduledAt >= now)
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());

  const pastSessions = sessions
    .filter((s) => s.scheduledAt < now)
    .sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());

  function formatDateTime(date: Date) {
    return date.toLocaleString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }

  function getStatusBadge(scheduledAt: Date, durationMins: number) {
    const endTime = new Date(scheduledAt.getTime() + durationMins * 60 * 1000);
    if (now < scheduledAt) {
      return <Badge variant="info">Scheduled</Badge>;
    } else if (now >= scheduledAt && now <= endTime) {
      return <Badge variant="success">Live Now</Badge>;
    } else {
      return <Badge variant="secondary">Completed</Badge>;
    }
  }

  const platformLabel: Record<string, string> = {
    ZOOM: "Zoom",
    GOOGLE_MEET: "Google Meet",
    TEAMS: "MS Teams",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Online Classes</h1>
          <p className="text-sm text-gray-500 mt-1">
            Schedule and manage virtual class sessions
          </p>
        </div>
        <Link href={`/schools/${params.schoolCode}/online-classes/new`}>
          <Button>+ Create Session</Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Total Sessions</p>
            <p className="text-2xl font-bold mt-1">{sessions.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Upcoming</p>
            <p className="text-2xl font-bold mt-1 text-blue-600">{upcomingSessions.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Completed</p>
            <p className="text-2xl font-bold mt-1 text-green-600">{pastSessions.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">With Recordings</p>
            <p className="text-2xl font-bold mt-1 text-purple-600">
              {sessions.filter((s) => s.recordingUrl).length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Classes */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">
          Upcoming Classes ({upcomingSessions.length})
        </h2>
        {upcomingSessions.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-gray-500 text-sm">No upcoming online class sessions</p>
              <Link
                href={`/schools/${params.schoolCode}/online-classes/new`}
                className="mt-2 text-sm text-blue-600 hover:underline inline-block"
              >
                Schedule a new session
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {upcomingSessions.map((s) => (
              <Card key={s.id} className="hover:border-gray-300 transition-colors">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/schools/${params.schoolCode}/online-classes/${s.id}`}
                          className="text-base font-semibold text-foreground hover:text-blue-600 truncate"
                        >
                          {s.title}
                        </Link>
                        {getStatusBadge(s.scheduledAt, s.durationMins)}
                        <Badge variant="outline">
                          {platformLabel[s.platform] ?? s.platform}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        {s.subject.name} ({s.subject.code}) -- {s.class.name}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {formatDateTime(s.scheduledAt)} | {s.durationMins} min
                      </p>
                      <p className="text-xs text-gray-400">
                        By: {s.conductedBy.user.name}
                      </p>
                      {s.notes && (
                        <p className="text-xs text-gray-500 mt-1 italic line-clamp-1">
                          {s.notes}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 flex flex-col gap-2 items-end">
                      <a
                        href={s.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button size="sm">Join</Button>
                      </a>
                      <Link href={`/schools/${params.schoolCode}/online-classes/${s.id}`}>
                        <Button variant="outline" size="sm">Details</Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Past Classes */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">
          Past Classes ({pastSessions.length})
        </h2>
        {pastSessions.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-gray-500 text-sm">No past sessions found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {pastSessions.map((s) => (
              <Card key={s.id} className="hover:border-gray-300 transition-colors">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/schools/${params.schoolCode}/online-classes/${s.id}`}
                          className="text-base font-semibold text-foreground hover:text-blue-600 truncate"
                        >
                          {s.title}
                        </Link>
                        {getStatusBadge(s.scheduledAt, s.durationMins)}
                        <Badge variant="outline">
                          {platformLabel[s.platform] ?? s.platform}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        {s.subject.name} ({s.subject.code}) -- {s.class.name}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {formatDateTime(s.scheduledAt)} | {s.durationMins} min
                      </p>
                      <p className="text-xs text-gray-400">
                        By: {s.conductedBy.user.name} | Attendance: {s.attendeeIds.length} students
                      </p>
                    </div>
                    <div className="shrink-0 flex flex-col gap-2 items-end">
                      <Link href={`/schools/${params.schoolCode}/online-classes/${s.id}`}>
                        <Button variant="outline" size="sm">Details</Button>
                      </Link>
                      {s.recordingUrl && (
                        <a
                          href={s.recordingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button variant="outline" size="sm">
                            View Recording
                          </Button>
                        </a>
                      )}
                      {!s.recordingUrl && (
                        <Badge variant="warning">No Recording</Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
