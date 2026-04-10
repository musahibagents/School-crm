import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import PerformanceReportsClient from "./_components/PerformanceReportsClient";

interface Props {
  params: { schoolCode: string };
}

export default async function PerformanceReportsPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR"]);
  const { tenantId, role, id: userId } = session.user;

  if (!tenantId) redirect("/login");

  // Get classes for filters (and the generate dialog)
  let classes: any[];

  if (role === "PROFESSOR") {
    // Professor: only classes they teach or mentor
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId },
      select: { id: true, mentorClassId: true },
    });

    if (staffProfile) {
      const assignments = await prisma.subjectAssignment.findMany({
        where: { staffProfileId: staffProfile.id },
        include: {
          subject: {
            include: {
              class: {
                include: { sections: { orderBy: { name: "asc" } } },
              },
            },
          },
        },
      });

      const classMap = new Map<
        string,
        { id: string; name: string; sections: { id: string; name: string }[] }
      >();
      for (const a of assignments) {
        const cls = a.subject.class;
        if (!classMap.has(cls.id)) {
          classMap.set(cls.id, {
            id: cls.id,
            name: cls.name,
            sections: cls.sections.map((s) => ({ id: s.id, name: s.name })),
          });
        }
      }

      // Include mentor class if not already there
      if (staffProfile.mentorClassId && !classMap.has(staffProfile.mentorClassId)) {
        const mentorClass = await prisma.class.findUnique({
          where: { id: staffProfile.mentorClassId },
          include: { sections: { orderBy: { name: "asc" } } },
        });
        if (mentorClass) {
          classMap.set(mentorClass.id, {
            id: mentorClass.id,
            name: mentorClass.name,
            sections: mentorClass.sections.map((s) => ({ id: s.id, name: s.name })),
          });
        }
      }

      classes = Array.from(classMap.values());
    } else {
      classes = [];
    }
  } else {
    // TENANT_ADMIN: all classes
    const allClasses = await prisma.class.findMany({
      where: { tenantId },
      include: { sections: { orderBy: { name: "asc" } } },
      orderBy: { numericGrade: "asc" },
    });
    classes = allClasses.map((cls) => ({
      id: cls.id,
      name: cls.name,
      sections: cls.sections.map((s) => ({ id: s.id, name: s.name })),
    }));
  }

  return (
    <div className="p-6 space-y-6">
      <PerformanceReportsClient
        tenantId={tenantId}
        schoolCode={params.schoolCode}
        role={role}
        classes={classes}
      />
    </div>
  );
}
