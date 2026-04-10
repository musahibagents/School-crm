import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

// GET /api/v1/marks/co-scholastic?studentId=&examId=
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
  const studentId = searchParams.get("studentId");
  const examId = searchParams.get("examId");

  if (!studentId || !examId) {
    return NextResponse.json(
      { error: "studentId and examId are required" },
      { status: 400 }
    );
  }

  const grades = await prisma.coScholasticGrade.findMany({
    where: { tenantId, studentId, examId },
    orderBy: { activity: "asc" },
  });

  return NextResponse.json({ data: grades });
}

// POST /api/v1/marks/co-scholastic
// Body: { studentId, examId, grades: [{ activity, grade, remarks? }] }
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (
    !can(session.user.role, "marks:enter") &&
    !can(session.user.role, "marks:read_all")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantId = session.user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  const body = await req.json();
  const { studentId, examId, grades } = body as {
    studentId: string;
    examId: string;
    grades: { activity: string; grade: string; remarks?: string }[];
  };

  if (!studentId || !examId || !Array.isArray(grades) || grades.length === 0) {
    return NextResponse.json(
      { error: "studentId, examId, and grades array are required" },
      { status: 400 }
    );
  }

  // Verify student belongs to tenant
  const student = await prisma.student.findFirst({
    where: { id: studentId, tenantId },
  });
  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  // Upsert each grade
  const results = await Promise.all(
    grades.map((g) =>
      prisma.coScholasticGrade.upsert({
        where: {
          studentId_examId_activity: {
            studentId,
            examId,
            activity: g.activity,
          },
        },
        update: {
          grade: g.grade,
          remarks: g.remarks ?? null,
        },
        create: {
          tenantId,
          studentId,
          examId,
          activity: g.activity,
          grade: g.grade,
          remarks: g.remarks ?? null,
        },
      })
    )
  );

  return NextResponse.json({ data: results });
}
