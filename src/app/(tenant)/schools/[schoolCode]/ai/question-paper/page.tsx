import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import QuestionPaperClient from "./QuestionPaperClient";

interface Props {
  params: { schoolCode: string };
}

export default async function QuestionPaperPage({ params }: Props) {
  const session = await requireRole(["PROFESSOR", "TENANT_ADMIN"]);
  const { tenantId, id: userId } = session.user;

  if (!tenantId) redirect("/login");

  // Get tenant/school info for the paper header
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { name: true },
  });

  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true },
  });

  // Get professor's assigned subjects with class info
  let assignedSubjects: Array<{
    subjectId: string;
    subjectName: string;
    subjectCode: string;
    classId: string;
    className: string;
    boardType: string;
    maxMarks: number;
  }> = [];

  if (session.user.role === "PROFESSOR" && staffProfile) {
    const assignments = await prisma.subjectAssignment.findMany({
      where: { staffProfileId: staffProfile.id },
      include: {
        subject: {
          include: {
            class: { select: { id: true, name: true, boardType: true } },
          },
        },
      },
    });

    assignedSubjects = assignments.map((a) => ({
      subjectId: a.subject.id,
      subjectName: a.subject.name,
      subjectCode: a.subject.code,
      classId: a.subject.class.id,
      className: a.subject.class.name,
      boardType: a.subject.class.boardType,
      maxMarks: a.subject.maxMarks,
    }));
  } else if (session.user.role === "TENANT_ADMIN") {
    const subjects = await prisma.subject.findMany({
      where: { tenantId },
      include: {
        class: { select: { id: true, name: true, boardType: true } },
      },
    });
    assignedSubjects = subjects.map((s) => ({
      subjectId: s.id,
      subjectName: s.name,
      subjectCode: s.code,
      classId: s.class.id,
      className: s.class.name,
      boardType: s.class.boardType,
      maxMarks: s.maxMarks,
    }));
  }

  // Deduplicate subjects by subjectId
  const seen = new Set<string>();
  assignedSubjects = assignedSubjects.filter((s) => {
    if (seen.has(s.subjectId)) return false;
    seen.add(s.subjectId);
    return true;
  });

  // Get exams for saving
  const exams = await prisma.exam.findMany({
    where: { tenantId },
    select: { id: true, name: true, examType: true },
    orderBy: { startDate: "desc" },
  });

  // Get saved question papers for this professor
  const savedPapers = await prisma.questionPaper.findMany({
    where: {
      tenantId,
      ...(session.user.role === "PROFESSOR"
        ? { uploadedById: userId }
        : {}),
    },
    include: {
      subject: { select: { name: true, code: true } },
      exam: { select: { name: true, examType: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return (
    <QuestionPaperClient
      tenantId={tenantId}
      schoolCode={params.schoolCode}
      schoolName={tenant?.name ?? "School"}
      assignedSubjects={assignedSubjects}
      exams={exams}
      savedPapers={savedPapers.map((p) => ({
        id: p.id,
        title: p.title,
        status: p.status,
        subjectName: p.subject.name,
        examName: p.exam.name,
        examType: p.exam.examType,
        createdAt: p.createdAt.toISOString(),
      }))}
    />
  );
}
