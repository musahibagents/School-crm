import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import ReportCardsClient from "./_components/ReportCardsClient";
import ReportCardView from "./_components/ReportCardView";
import ReportCardTabs from "./_components/ReportCardTabs";

interface Props {
  params: Promise<{ schoolCode: string }>;
}

export default async function ReportCardsPage({ params }: Props) {
  const { schoolCode } = await params;
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR"]);
  const tenantId = session.user.tenantId!;

  const classes = await prisma.class.findMany({
    where: { tenantId },
    include: { sections: true },
    orderBy: { numericGrade: "asc" },
  });

  const exams = await prisma.exam.findMany({
    where: { tenantId },
    orderBy: { startDate: "desc" },
  });

  const serializedClasses = classes.map((c) => ({
    id: c.id,
    name: c.name,
    sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
  }));

  const serializedExams = exams.map((e) => ({
    id: e.id,
    name: e.name,
    examType: e.examType,
  }));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Report Cards</h1>
          <p className="text-sm text-muted-foreground mt-1">
            View and generate student report cards with CBSE 9-point grading
          </p>
        </div>
      </div>

      <ReportCardTabs
        classListView={
          <ReportCardsClient
            classes={serializedClasses}
            exams={serializedExams}
            schoolCode={schoolCode}
          />
        }
        detailView={
          <ReportCardView
            classes={serializedClasses}
            exams={serializedExams}
            schoolCode={schoolCode}
          />
        }
      />
    </div>
  );
}
