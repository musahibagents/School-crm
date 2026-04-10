import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { MarksPageClient } from "@/components/marks/marks-page-client";

interface PageProps {
  params: Promise<{ schoolCode: string; studentId: string }>;
  searchParams: Promise<{ academicYearId?: string }>;
}

export default async function ChildMarksPage({ params, searchParams }: PageProps) {
  const { schoolCode, studentId } = await params;
  const resolvedSearchParams = await searchParams;
  const session = await requireRole(["PARENT"]);
  const userId = session.user.id!;
  const tenantId = session.user.tenantId!;

  // Verify GuardianStudent link
  const link = await prisma.guardianStudent.findFirst({
    where: {
      guardian: { userId },
      studentId: studentId,
    },
    include: {
      student: {
        include: {
          class: { include: { academicYear: true } },
          section: true,
        },
      },
    },
  });

  if (!link) redirect(`/schools/${schoolCode}/parent/dashboard`);

  const student = link.student;
  if (student.tenantId !== tenantId) redirect(`/schools/${schoolCode}/parent/dashboard`);

  const academicYears = await prisma.academicYear.findMany({
    where: { tenantId },
    orderBy: { startDate: "desc" },
    select: { id: true, name: true, isCurrent: true },
  });

  const currentYear = academicYears.find((y) => y.isCurrent) ?? academicYears[0];
  const selectedYearId = resolvedSearchParams.academicYearId ?? currentYear?.id;

  const marks = await prisma.mark.findMany({
    where: {
      studentId: studentId,
      tenantId,
      exam: {
        tenantId,
        isPublished: true,
        ...(selectedYearId ? { academicYearId: selectedYearId } : {}),
      },
    },
    include: {
      exam: {
        select: { id: true, name: true, examType: true, startDate: true, endDate: true },
      },
      subject: {
        select: { id: true, name: true, code: true, maxMarks: true, passingMarks: true },
      },
    },
    orderBy: [{ exam: { startDate: "asc" } }, { subject: { name: "asc" } }],
  });

  const [totalAttendance, presentCount] = await Promise.all([
    prisma.attendance.count({ where: { studentId: studentId, tenantId } }),
    prisma.attendance.count({ where: { studentId: studentId, tenantId, status: "PRESENT" } }),
  ]);

  const attendancePct = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : null;
  const studentClassName = [student.class?.name, student.section?.name].filter(Boolean).join(" - ");

  const serializedMarks = marks.map((m) => ({
    id: m.id,
    marksObtained: Number(m.marksObtained),
    maxMarks: Number(m.maxMarks),
    grade: m.grade,
    remarks: m.remarks,
    exam: {
      id: m.exam.id,
      name: m.exam.name,
      examType: m.exam.examType,
      startDate: m.exam.startDate.toISOString(),
    },
    subject: {
      id: m.subject.id,
      name: m.subject.name,
      code: m.subject.code,
      maxMarks: m.subject.maxMarks,
      passingMarks: m.subject.passingMarks,
    },
  }));

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Breadcrumb ─────────────────────────────── */}
      <Link
        href={`/schools/${schoolCode}/parent/dashboard`}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      {/* ── Page Header ─────────────────────────────── */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-100 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display text-foreground">{student.name}</h1>
              <p className="text-sm text-muted-foreground">
                {studentClassName} &bull; Adm. No: {student.admissionNumber}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Marks Report</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Marks Content ───────────────────────────── */}
      <Card>
        <CardContent className="p-5">
          <MarksPageClient
            studentId={studentId}
            studentName={student.name}
            className={studentClassName}
            allMarks={serializedMarks}
            academicYears={academicYears}
            currentAcademicYearId={selectedYearId ?? ""}
            attendancePct={attendancePct}
            schoolCode={schoolCode}
          />
        </CardContent>
      </Card>
    </div>
  );
}
