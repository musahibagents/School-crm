import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import TimetableEditor from "./_components/TimetableEditor";

interface Props {
  params: { schoolCode: string };
}

export default async function ManageTimetablePage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const { tenantId, branchId } = session.user;

  if (!tenantId) redirect("/login");

  // Resolve branch — use session branchId or fall back to first active branch
  let resolvedBranchId = branchId;
  if (!resolvedBranchId) {
    const branch = await prisma.branch.findFirst({
      where: { tenantId, isActive: true },
      select: { id: true },
    });
    resolvedBranchId = branch?.id ?? null;
  }

  if (!resolvedBranchId) {
    return (
      <div className="p-6">
        <p className="text-gray-500">
          No active branch found. Please set up a branch first.
        </p>
      </div>
    );
  }

  // Fetch classes with sections for this tenant
  const classes = await prisma.class.findMany({
    where: { tenantId, branchId: resolvedBranchId },
    include: {
      sections: { orderBy: { name: "asc" } },
      academicYear: { select: { id: true, name: true, isCurrent: true } },
    },
    orderBy: { numericGrade: "asc" },
  });

  // Fetch subjects grouped by class
  const subjects = await prisma.subject.findMany({
    where: { tenantId },
    select: { id: true, name: true, code: true, classId: true },
    orderBy: { name: "asc" },
  });

  // Fetch staff profiles with user names
  const staffProfiles = await prisma.staffProfile.findMany({
    where: {
      user: { tenantId },
      relievingDate: null,
    },
    select: {
      id: true,
      designation: true,
      user: { select: { name: true } },
    },
    orderBy: { user: { name: "asc" } },
  });

  // Fetch academic years
  const academicYears = await prisma.academicYear.findMany({
    where: { tenantId },
    orderBy: { startDate: "desc" },
  });

  // Serialize data for the client component
  const classesData = classes.map((c) => ({
    id: c.id,
    name: c.name,
    numericGrade: c.numericGrade,
    academicYearId: c.academicYearId,
    sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
  }));

  const subjectsData = subjects.map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    classId: s.classId,
  }));

  const staffData = staffProfiles.map((sp) => ({
    id: sp.id,
    name: sp.user.name ?? "Unnamed",
    designation: sp.designation,
  }));

  const academicYearsData = academicYears.map((ay) => ({
    id: ay.id,
    name: ay.name,
    isCurrent: ay.isCurrent,
  }));

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <Link
          href={`/schools/${params.schoolCode}/timetable`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Timetable
        </Link>
        <h1 className="text-2xl font-bold font-display text-foreground">Manage Timetable</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Create and edit class timetables. Select a class, section, and academic year to get started.
        </p>
      </div>

      <TimetableEditor
        classes={classesData}
        subjects={subjectsData}
        staffProfiles={staffData}
        academicYears={academicYearsData}
        schoolCode={params.schoolCode}
        tenantId={tenantId}
        branchId={resolvedBranchId}
      />
    </div>
  );
}
