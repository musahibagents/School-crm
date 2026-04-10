import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AttendanceReports from "./_components/AttendanceReports";

interface Props {
  params: { schoolCode: string };
}

export default async function AttendanceReportsPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR"]);
  const { tenantId, role } = session.user;

  if (!tenantId) redirect("/login");

  // Fetch filter data server-side for initial render
  let assignedClassIds: string[] | null = null;

  if (role === "PROFESSOR") {
    const userId = session.user.id ?? session.user.uniqueId;
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId },
      select: { id: true },
    });
    if (staffProfile) {
      const assignments = await prisma.subjectAssignment.findMany({
        where: { staffProfileId: staffProfile.id },
        include: { subject: { select: { classId: true } } },
      });
      assignedClassIds = Array.from(new Set(assignments.map((a) => a.subject.classId)));
    } else {
      assignedClassIds = [];
    }
  }

  const classFilter = assignedClassIds ? { id: { in: assignedClassIds } } : {};

  const [classes, academicYears] = await Promise.all([
    prisma.class.findMany({
      where: { tenantId, ...classFilter },
      include: { sections: { orderBy: { name: "asc" } } },
      orderBy: { numericGrade: "asc" },
    }),
    prisma.academicYear.findMany({
      where: { tenantId },
      orderBy: { startDate: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Attendance Reports &amp; Analytics
          </h1>
          <p className="text-muted-foreground mt-1">
            Analyze attendance trends, identify defaulters, and export reports
          </p>
        </div>
      </div>

      <AttendanceReports
        tenantId={tenantId}
        schoolCode={params.schoolCode}
        role={role}
        classes={classes.map((c) => ({
          id: c.id,
          name: c.name,
          numericGrade: c.numericGrade,
          sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
        }))}
        academicYears={academicYears.map((ay) => ({
          id: ay.id,
          name: ay.name,
          isCurrent: ay.isCurrent,
        }))}
      />
    </div>
  );
}
