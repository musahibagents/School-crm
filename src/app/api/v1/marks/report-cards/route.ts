import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TENANT_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantId = session.user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  const { searchParams } = request.nextUrl;
  const classId = searchParams.get("classId");
  const sectionId = searchParams.get("sectionId");
  const examId = searchParams.get("examId");

  if (!classId || !sectionId || !examId) {
    return NextResponse.json(
      { error: "classId, sectionId, and examId are required" },
      { status: 400 }
    );
  }

  // Verify exam belongs to tenant
  const exam = await prisma.exam.findFirst({ where: { id: examId, tenantId } });
  if (!exam) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }

  // Get students in section with their marks for this exam
  const students = await prisma.student.findMany({
    where: {
      tenantId,
      classId,
      sectionId,
      isActive: true,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      rollNumber: true,
      marks: {
        where: { examId, tenantId },
        select: {
          marksObtained: true,
          maxMarks: true,
        },
      },
    },
    orderBy: [{ name: "asc" }],
  });

  // Calculate totals and percentages
  const results = students.map((s) => {
    const totalMarks = s.marks.reduce((sum, m) => sum + Number(m.marksObtained), 0);
    const maxTotal = s.marks.reduce((sum, m) => sum + Number(m.maxMarks), 0);
    const percentage = maxTotal > 0 ? (totalMarks / maxTotal) * 100 : 0;

    return {
      studentId: s.id,
      name: s.name,
      rollNumber: s.rollNumber,
      totalMarks,
      maxTotal,
      percentage,
      rank: 0,
    };
  });

  // Sort by percentage desc and assign ranks
  results.sort((a, b) => b.percentage - a.percentage);
  results.forEach((r, i) => {
    r.rank = i + 1;
  });

  return NextResponse.json({ data: results });
}
