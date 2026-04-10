import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { formatDateTime, getInitials } from "@/lib/utils";
import Link from "next/link";
import { Monitor, Video, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

interface Props {
  params: Promise<{ schoolCode: string }>;
  searchParams: Promise<{ child?: string }>;
}

const platformLabel: Record<string, string> = {
  ZOOM: "Zoom",
  GOOGLE_MEET: "Google Meet",
  TEAMS: "MS Teams",
};

export default async function ParentOnlineClassesPage({ params, searchParams }: Props) {
  const { schoolCode } = await params;
  const resolvedSearchParams = await searchParams;
  const session = await requireRole(["PARENT"]);
  const userId = session.user.id!;
  const tenantId = session.user.tenantId;

  if (!tenantId) redirect("/login");

  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId },
    include: {
      guardianStudents: {
        where: { student: { isActive: true } },
        include: {
          student: {
            select: {
              id: true, name: true, uniqueId: true, classId: true,
              class: { select: { id: true, name: true } },
              section: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { isPrimary: "desc" },
      },
    },
  });

  const children = guardianProfile?.guardianStudents.map((gs) => gs.student) ?? [];

  if (children.length === 0) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Online Classes</h1>
          <p className="text-sm text-muted-foreground mt-1">View your child&apos;s virtual class sessions</p>
        </div>
        <div className="flex flex-col items-center justify-center py-16">
          <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
            <Monitor className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold text-foreground">No Children Linked</h3>
          <p className="text-sm text-muted-foreground mt-1">No children linked to your account.</p>
        </div>
      </div>
    );
  }

  const selectedChildId = resolvedSearchParams.child || children[0]?.id;
  const selectedChild = children.find((c) => c.id === selectedChildId) || children[0];

  if (!selectedChild?.classId) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Online Classes</h1>
        </div>
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-6 text-center">
            <p className="text-sm text-amber-700">No class assigned to the selected child.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const now = new Date();
  const sessions = await prisma.onlineClassSession.findMany({
    where: { tenantId, classId: selectedChild.classId },
    include: {
      class: { select: { name: true } },
      subject: { select: { name: true, code: true } },
      conductedBy: { include: { user: { select: { name: true } } } },
    },
    orderBy: { scheduledAt: "desc" },
  });

  const upcomingSessions = sessions
    .filter((s) => s.scheduledAt >= now)
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());

  const pastSessions = sessions
    .filter((s) => s.scheduledAt < now)
    .sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Page Header ─────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Online Classes</h1>
        <p className="text-sm text-muted-foreground mt-1">
          View your child&apos;s virtual class sessions
        </p>
      </div>

      {/* ── Child Selector ──────────────────────────── */}
      {children.length > 1 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Select Child:</span>
              <div className="flex flex-wrap gap-2">
                {children.map((child) => (
                  <Button
                    key={child.id}
                    variant={child.id === selectedChild.id ? "default" : "outline"}
                    size="sm"
                    asChild
                  >
                    <Link href={`?child=${child.id}`}>
                      {child.name} ({child.class?.name})
                    </Link>
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Selected Child Info ──────────────────────── */}
      <Card>
        <CardContent className="p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
            {getInitials(selectedChild.name)}
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{selectedChild.name}</p>
            <p className="text-xs text-muted-foreground">
              {selectedChild.class?.name}
              {selectedChild.section ? ` - ${selectedChild.section.name}` : ""}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* ── Upcoming Classes ─────────────────────────── */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">
          Upcoming Classes ({upcomingSessions.length})
        </h2>
        {upcomingSessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
              <Monitor className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">No upcoming online classes scheduled.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {upcomingSessions.map((s) => {
              const endTime = new Date(s.scheduledAt.getTime() + s.durationMins * 60 * 1000);
              const isLive = now >= s.scheduledAt && now <= endTime;

              return (
                <Card key={s.id}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-semibold text-foreground">{s.title}</span>
                          {isLive && <Badge className="bg-green-100 text-green-800">Live Now</Badge>}
                          {!isLive && <Badge className="bg-blue-100 text-blue-800">Upcoming</Badge>}
                          <Badge variant="outline">
                            {platformLabel[s.platform] ?? s.platform}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {s.subject.name} ({s.subject.code}) — {s.class.name}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {formatDateTime(s.scheduledAt)} | {s.durationMins} min
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Teacher: {s.conductedBy.user.name}
                        </p>
                      </div>
                      <Button size="sm" asChild>
                        <a href={s.meetingLink} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4 mr-1" />
                          {isLive ? "Join Now" : "Join Link"}
                        </a>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Past Classes ─────────────────────────────── */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">
          Past Classes ({pastSessions.length})
        </h2>
        {pastSessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
              <Video className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">No past classes yet.</p>
          </div>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Date & Time</TableHead>
                    <TableHead className="hidden md:table-cell">Teacher</TableHead>
                    <TableHead className="hidden md:table-cell">Duration</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Recording</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pastSessions.map((s) => {
                    const attended = s.attendeeIds.includes(selectedChild.uniqueId);
                    return (
                      <TableRow key={s.id}>
                        <TableCell>
                          <p className="font-medium text-foreground">{s.title}</p>
                          <p className="text-xs text-muted-foreground">{s.subject.name}</p>
                        </TableCell>
                        <TableCell className="text-sm text-foreground whitespace-nowrap">
                          {formatDateTime(s.scheduledAt)}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden md:table-cell">
                          {s.conductedBy.user.name}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden md:table-cell">
                          {s.durationMins} min
                        </TableCell>
                        <TableCell className="text-center">
                          {attended ? (
                            <Badge className="bg-green-100 text-green-800">Attended</Badge>
                          ) : (
                            <Badge className="bg-red-100 text-red-800">Missed</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {s.recordingUrl ? (
                            <Button variant="outline" size="sm" asChild>
                              <a href={s.recordingUrl} target="_blank" rel="noopener noreferrer">
                                Watch
                              </a>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Not available</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
