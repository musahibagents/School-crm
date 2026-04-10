import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

// GET /api/v1/marks/teacher-remarks?studentId=&examId=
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

  const remark = await prisma.teacherRemark.findUnique({
    where: {
      studentId_examId: { studentId, examId },
    },
  });

  return NextResponse.json({ data: remark });
}

// POST /api/v1/marks/teacher-remarks
// Body: { studentId, examId, remark }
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
  const { studentId, examId, remark } = body as {
    studentId: string;
    examId: string;
    remark: string;
  };

  if (!studentId || !examId || !remark) {
    return NextResponse.json(
      { error: "studentId, examId, and remark are required" },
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

  const result = await prisma.teacherRemark.upsert({
    where: {
      studentId_examId: { studentId, examId },
    },
    update: {
      remark,
      teacherId: session.user.id!,
    },
    create: {
      tenantId,
      studentId,
      examId,
      remark,
      teacherId: session.user.id!,
    },
  });

  return NextResponse.json({ data: result });
}
