import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AddStudentForm from "./_components/AddStudentForm";

interface Props {
  params: { schoolCode: string };
}

export default async function NewStudentPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const [classes, mainBranch] = await Promise.all([
    prisma.class.findMany({
      where: { tenantId },
      include: { sections: true },
      orderBy: { numericGrade: "asc" },
    }),
    prisma.branch.findFirst({
      where: { tenantId, isMainBranch: true },
      select: { id: true },
    }),
  ]);

  const classesData = classes.map((c) => ({
    id: c.id,
    name: c.name,
    boardType: c.boardType,
    sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
  }));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Link
        href={`/schools/${params.schoolCode}/students`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Students
      </Link>

      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Add Student</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Fill in student and guardian details
        </p>
      </div>

      <AddStudentForm
        classes={classesData}
        schoolCode={params.schoolCode}
        defaultBranchId={mainBranch?.id ?? ""}
      />
    </div>
  );
}
