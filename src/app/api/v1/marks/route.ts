import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { calculateGrade } from "@/lib/utils";

// GET /api/v1/marks?examId=&subjectId=&sectionId=
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantId = session.user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  const { searchParams } = new URL(req.url);
  const examId = searchParams.get("examId");
  const subjectId = searchParams.get("subjectId");
  const sectionId = searchParams.get("sectionId");

  if (!examId || !subjectId || !sectionId) {
    return NextResponse.json(
      { error: "examId, subjectId, and sectionId are required" },
      { status: 400 }
    );
  }

  // Verify exam belongs to tenant
  const exam = await prisma.exam.findFirst({ where: { id: examId, tenantId } });
  if (!exam) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }

  // Get subject for maxMarks and classId
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, tenantId },
  });
  if (!subject) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  // For professors: verify assignment
  if (session.user.role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId: session.user.id!, user: { tenantId } },
    });
    if (staffProfile) {
      const assignment = await prisma.subjectAssignment.findFirst({
        where: { staffProfileId: staffProfile.id, subjectId },
      });
      if (!assignment) {
        return NextResponse.json({ error: "Forbidden: not assigned to this subject" }, { status: 403 });
      }
    }
  }

  // Fetch students in section with their marks
  const students = await prisma.student.findMany({
    where: {
      tenantId,
      classId: subject.classId,
      sectionId,
      isActive: true,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      rollNumber: true,
      admissionNumber: true,
      marks: {
        where: { examId, subjectId },
        select: {
          id: true,
          marksObtained: true,
          maxMarks: true,
          grade: true,
          remarks: true,
        },
      },
    },
    orderBy: [{ rollNumber: "asc" }, { name: "asc" }],
  });

  const data = students.map((s) => ({
    studentId: s.id,
    name: s.name,
    rollNumber: s.rollNumber,
    admissionNumber: s.admissionNumber,
    markId: s.marks[0]?.id || null,
    marksObtained: s.marks[0] ? Number(s.marks[0].marksObtained) : null,
    maxMarks: Number(subject.maxMarks),
    grade: s.marks[0]?.grade || null,
    remarks: s.marks[0]?.remarks || null,
  }));

  return NextResponse.json({ data });
}

// POST /api/v1/marks — save marks (bulk)
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantId = session.user.tenantId;
  const userId = session.user.id!;
  if (!tenantId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  const role = session.user.role;
  if (role !== "TENANT_ADMIN" && role !== "PROFESSOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { examId, subjectId, marks } = body;

  if (!examId || !subjectId || !Array.isArray(marks)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  // Verify exam belongs to tenant and is not published
  const exam = await prisma.exam.findFirst({ where: { id: examId, tenantId } });
  if (!exam) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }
  if (exam.isPublished) {
    return NextResponse.json({ error: "Exam is published. Marks are locked." }, { status: 403 });
  }

  // Get subject maxMarks
  const subject = await prisma.subject.findFirst({ where: { id: subjectId, tenantId } });
  if (!subject) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  const ipAddress =
    req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";

  let count = 0;

  await prisma.$transaction(async (tx) => {
    for (const m of marks) {
      const grade = calculateGrade(m.marksObtained, Number(subject.maxMarks));

      const existing = await tx.mark.findUnique({
        where: {
          examId_studentId_subjectId: {
            examId,
            studentId: m.studentId,
            subjectId,
          },
        },
      });

      if (existing) {
        const oldData = {
          marksObtained: Number(existing.marksObtained),
          maxMarks: Number(existing.maxMarks),
          grade: existing.grade,
          remarks: existing.remarks,
        };

        await tx.mark.update({
          where: { id: existing.id },
          data: {
            marksObtained: m.marksObtained,
            maxMarks: subject.maxMarks,
            grade,
            remarks: m.remarks || null,
          },
        });

        await tx.auditLog.create({
          data: {
            tenantId,
            userId,
            action: "mark.updated",
            entityType: "Mark",
            entityId: existing.id,
            oldData,
            newData: {
              marksObtained: m.marksObtained,
              maxMarks: Number(subject.maxMarks),
              grade,
              remarks: m.remarks || null,
            },
            ipAddress,
          },
        });
      } else {
        const created = await tx.mark.create({
          data: {
            tenantId,
            examId,
            studentId: m.studentId,
            subjectId,
            marksObtained: m.marksObtained,
            maxMarks: subject.maxMarks,
            grade,
            remarks: m.remarks || null,
            enteredById: userId,
          },
        });

        await tx.auditLog.create({
          data: {
            tenantId,
            userId,
            action: "mark.created",
            entityType: "Mark",
            entityId: created.id,
            oldData: Prisma.JsonNull,
            newData: {
              marksObtained: m.marksObtained,
              maxMarks: Number(subject.maxMarks),
              grade,
              remarks: m.remarks || null,
            },
            ipAddress,
          },
        });
      }

      count++;
    }
  });

  return NextResponse.json({ success: true, count });
}
