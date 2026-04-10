import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { FileText, Shield, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import MarksClient from "./_components/MarksClient";

interface Props {
  params: Promise<{ schoolCode: string }>;
}

export default async function MarksPage({ params }: Props) {
  const { schoolCode } = await params;
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR"]);
  const tenantId = session.user.tenantId!;
  const role = session.user.role;
  const userId = session.user.id!;

  // Check for academic year
  const academicYear = await prisma.academicYear.findFirst({
    where: { tenantId, isCurrent: true },
  });

  if (!academicYear) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold font-display text-foreground">Marks Entry</h1>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold mb-2">No Academic Year Configured</h2>
            <p className="text-muted-foreground mb-4">
              Please configure an academic year before entering marks.
            </p>
            {role === "TENANT_ADMIN" && (
              <Button asChild>
                <Link href={`/schools/${schoolCode}/settings`}>Go to Settings</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Fetch exams
  const exams = await prisma.exam.findMany({
    where: { tenantId, academicYearId: academicYear.id },
    orderBy: { startDate: "desc" },
  });

  if (exams.length === 0) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold font-display text-foreground">Marks Entry</h1>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold mb-2">No Exams Created Yet</h2>
            <p className="text-muted-foreground mb-4">
              Create exams before entering marks.
            </p>
            {role === "TENANT_ADMIN" && (
              <Button asChild>
                <Link href={`/schools/${schoolCode}/academics/exams`}>Manage Exams</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // For PROFESSOR: fetch assigned subjects
  let subjects: any[] = [];
  let staffProfile = null;

  if (role === "PROFESSOR") {
    staffProfile = await prisma.staffProfile.findFirst({ where: { userId } });
    if (staffProfile) {
      const assignments = await prisma.subjectAssignment.findMany({
        where: { staffProfileId: staffProfile.id, academicYearId: academicYear.id },
        include: { subject: { include: { class: { include: { sections: true } } } } },
      });
      subjects = assignments.map((a) => a.subject);
    }
  } else {
    // ADMIN: all subjects
    subjects = await prisma.subject.findMany({
      where: { tenantId },
      include: { class: { include: { sections: true } } },
    });
  }

  if (subjects.length === 0) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold font-display text-foreground">Marks Entry</h1>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold mb-2">
              {role === "PROFESSOR"
                ? "No Subjects Assigned to You"
                : "No Subjects Found"}
            </h2>
            <p className="text-muted-foreground">
              {role === "PROFESSOR"
                ? "No subjects have been assigned to you for this academic year."
                : "Create subjects before entering marks."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const serializedExams = exams.map((e) => ({
    id: e.id,
    name: e.name,
    examType: e.examType,
    isPublished: e.isPublished,
  }));

  const serializedSubjects = subjects.map((s: any) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    maxMarks: Number(s.maxMarks),
    classId: s.classId,
    className: s.class.name,
    sections: (s.class.sections || []).map((sec: any) => ({
      id: sec.id,
      name: sec.name,
    })),
  }));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Marks Entry</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Enter and manage student marks for exams
          </p>
        </div>
        {role === "TENANT_ADMIN" && (
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={`/schools/${schoolCode}/marks/audit`}>
                <Shield className="w-4 h-4 mr-2" />
                Audit Log
              </Link>
            </Button>
            <Button asChild>
              <Link href={`/schools/${schoolCode}/marks/report-cards`}>
                <FileText className="w-4 h-4 mr-2" />
                View Report Cards
              </Link>
            </Button>
          </div>
        )}
      </div>

      <MarksClient
        exams={serializedExams}
        subjects={serializedSubjects}
        schoolCode={schoolCode}
      />
    </div>
  );
}
