import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import PTMClient from "./PTMClient";

interface Props {
  params: { schoolCode: string };
}

export default async function PTMPage({ params }: Props) {
  const session = await requireRole(["PROFESSOR", "TENANT_ADMIN"]);
  const { tenantId, id: userId } = session.user;

  if (!tenantId) redirect("/login");

  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true, mentorClassId: true },
  });

  // Get PTM sessions for professor's classes
  // For professors: sessions for classes they teach
  // For admins: all sessions for the tenant

  let classIdsToFilter: string[] | undefined;

  if (session.user.role === "PROFESSOR" && staffProfile) {
    const assignments = await prisma.subjectAssignment.findMany({
      where: { staffProfileId: staffProfile.id },
      include: { subject: { select: { classId: true } } },
    });
    classIdsToFilter = Array.from(new Set(assignments.map((a) => a.subject.classId)));

    // Also include mentor class
    if (staffProfile.mentorClassId) {
      classIdsToFilter.push(staffProfile.mentorClassId);
      classIdsToFilter = Array.from(new Set(classIdsToFilter));
    }
  }

  const now = new Date();

  const ptmSessions = await prisma.pTMSession.findMany({
    where: {
      tenantId,
      ...(classIdsToFilter && classIdsToFilter.length > 0
        ? { classId: { in: classIdsToFilter } }
        : {}),
    },
    include: {
      meetings: {
        select: {
          id: true,
          studentId: true,
          guardianUserId: true,
          slotTime: true,
          durationMinutes: true,
          status: true,
          notes: true,
        },
      },
    },
    orderBy: { scheduledDate: "asc" },
  });

  // Fetch class names
  const classIds = ptmSessions.map((s) => s.classId);
  const classes = await prisma.class.findMany({
    where: { id: { in: classIds } },
    select: { id: true, name: true },
  });
  const classNameMap = new Map(classes.map((c) => [c.id, c.name]));

  // Fetch guardian/student names for booked meetings
  const studentIds = ptmSessions.flatMap((s) => s.meetings.map((m) => m.studentId));
  const guardianUserIds = ptmSessions.flatMap((s) => s.meetings.map((m) => m.guardianUserId));

  const [students, guardianUsers] = await Promise.all([
    prisma.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, name: true, admissionNumber: true },
    }),
    prisma.user.findMany({
      where: { id: { in: guardianUserIds } },
      select: { id: true, name: true },
    }),
  ]);

  const studentMap = new Map(students.map((s) => [s.id, s]));
  const guardianMap = new Map(guardianUsers.map((u) => [u.id, u]));

  return (
    <PTMClient
      tenantId={tenantId}
      schoolCode={params.schoolCode}
      staffProfileId={staffProfile?.id ?? null}
      now={now.toISOString()}
      sessions={ptmSessions.map((s) => ({
        id: s.id,
        title: s.title,
        scheduledDate: s.scheduledDate.toISOString().split("T")[0]!,
        startTime: s.startTime,
        endTime: s.endTime,
        venue: s.venue,
        status: s.status,
        notes: s.notes,
        classId: s.classId,
        className: classNameMap.get(s.classId) ?? s.classId,
        organizerId: s.organizerId,
        meetings: s.meetings.map((m) => ({
          id: m.id,
          studentId: m.studentId,
          studentName: studentMap.get(m.studentId)?.name ?? "Unknown",
          admissionNumber: studentMap.get(m.studentId)?.admissionNumber ?? "",
          guardianUserId: m.guardianUserId,
          guardianName: guardianMap.get(m.guardianUserId)?.name ?? "Unknown",
          slotTime: m.slotTime,
          durationMinutes: m.durationMinutes,
          status: m.status,
          notes: m.notes,
        })),
      }))}
    />
  );
}
