import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import NewSessionForm from "./_components/NewSessionForm";

interface Props {
  params: { schoolCode: string };
}

export default async function NewOnlineClassPage({ params }: Props) {
  const session = await requireRole(["PROFESSOR", "TENANT_ADMIN"]);
  const { tenantId, id: userId, role } = session.user;

  if (!tenantId) redirect("/login");

  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true },
  });

  // Get classes and subjects based on role
  let assignedSubjects: Array<{
    subjectId: string;
    subjectName: string;
    subjectCode: string;
    classId: string;
    className: string;
  }> = [];

  let classOptions: Array<{
    id: string;
    name: string;
    sections: Array<{ id: string; name: string }>;
  }> = [];

  if (role === "PROFESSOR" && staffProfile) {
    // Professor: only assigned subjects/classes
    const assignments = await prisma.subjectAssignment.findMany({
      where: { staffProfileId: staffProfile.id },
      include: {
        subject: {
          include: {
            class: {
              select: { id: true, name: true, sections: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
            },
          },
        },
      },
    });

    const seenSubjects = new Set<string>();
    const seenClasses = new Set<string>();

    for (const a of assignments) {
      if (!seenSubjects.has(a.subject.id)) {
        seenSubjects.add(a.subject.id);
        assignedSubjects.push({
          subjectId: a.subject.id,
          subjectName: a.subject.name,
          subjectCode: a.subject.code,
          classId: a.subject.class.id,
          className: a.subject.class.name,
        });
      }
      if (!seenClasses.has(a.subject.class.id)) {
        seenClasses.add(a.subject.class.id);
        classOptions.push({
          id: a.subject.class.id,
          name: a.subject.class.name,
          sections: a.subject.class.sections,
        });
      }
    }
  } else {
    // Admin: all classes and subjects
    const classes = await prisma.class.findMany({
      where: { branch: { tenantId } },
      include: {
        sections: { select: { id: true, name: true }, orderBy: { name: "asc" } },
      },
      orderBy: { numericGrade: "asc" },
    });

    classOptions = classes.map((c) => ({
      id: c.id,
      name: c.name,
      sections: c.sections,
    }));

    const subjects = await prisma.subject.findMany({
      where: { tenantId },
      include: { class: { select: { id: true, name: true } } },
      orderBy: { name: "asc" },
    });

    assignedSubjects = subjects.map((s) => ({
      subjectId: s.id,
      subjectName: s.name,
      subjectCode: s.code,
      classId: s.class.id,
      className: s.class.name,
    }));
  }

  // Get staff profiles for admin to assign a conductor
  let staffOptions: Array<{ id: string; name: string }> = [];
  if (role === "TENANT_ADMIN") {
    const staff = await prisma.staffProfile.findMany({
      where: { user: { tenantId, isActive: true, role: "PROFESSOR" } },
      include: { user: { select: { name: true } } },
      orderBy: { user: { name: "asc" } },
    });
    staffOptions = staff.map((s) => ({ id: s.id, name: s.user.name }));
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Schedule Online Class</h1>
        <p className="text-sm text-gray-500 mt-1">
          Create a new virtual class session for your students
        </p>
      </div>

      <NewSessionForm
        tenantId={tenantId}
        schoolCode={params.schoolCode}
        classes={classOptions}
        subjects={assignedSubjects}
        staffOptions={staffOptions}
        isAdmin={role === "TENANT_ADMIN"}
      />
    </div>
  );
}
