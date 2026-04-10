import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

const saveQuestionPaperSchema = z.object({
  tenantId: z.string(),
  subjectId: z.string(),
  examId: z.string(),
  title: z.string().min(1),
  content: z.string().min(1),
  aiPrompt: z.string().optional(),
  status: z.enum(["DRAFT", "SUBMITTED_FOR_REVIEW"]),
});

// POST /api/v1/question-papers — save a generated question paper
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "qpaper:upload")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = saveQuestionPaperSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { tenantId, subjectId, examId, title, content, aiPrompt, status } = parsed.data;

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Verify professor is assigned to this subject
  const userId = session.user.id ?? session.user.uniqueId;

  if (session.user.role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId },
      select: { id: true },
    });

    if (!staffProfile) {
      return NextResponse.json({ error: "Staff profile not found" }, { status: 404 });
    }

    const assignment = await prisma.subjectAssignment.findFirst({
      where: {
        staffProfileId: staffProfile.id,
        subjectId,
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { error: "Forbidden: not assigned to this subject" },
        { status: 403 }
      );
    }
  }

  // Verify exam belongs to this tenant
  const exam = await prisma.exam.findFirst({
    where: { id: examId, tenantId },
    select: { id: true },
  });

  if (!exam) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }

  const questionPaper = await prisma.questionPaper.create({
    data: {
      tenantId,
      subjectId,
      examId,
      title,
      content,
      aiPrompt: aiPrompt ?? null,
      aiGenerated: true,
      status,
      uploadedById: userId,
    },
  });

  return NextResponse.json({ success: true, questionPaper }, { status: 201 });
}

// GET /api/v1/question-papers?tenantId=&subjectId=
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "qpaper:upload") && !can(session.user.role, "qpaper:review")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId;
  const subjectId = searchParams.get("subjectId");

  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  // Verify tenant access
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // For professors: only show their own question papers
  let uploadedByIdFilter: string | undefined;
  if (session.user.role === "PROFESSOR") {
    uploadedByIdFilter = session.user.id ?? session.user.uniqueId;
  }

  const questionPapers = await prisma.questionPaper.findMany({
    where: {
      tenantId,
      ...(subjectId ? { subjectId } : {}),
      ...(uploadedByIdFilter ? { uploadedById: uploadedByIdFilter } : {}),
    },
    include: {
      subject: { select: { name: true, code: true } },
      exam: { select: { name: true, examType: true, startDate: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ questionPapers });
}
