import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateCBSEGrade, getCBSEGradePoint } from "@/lib/utils";

// GET /api/v1/marks/report-card-detail?studentId=&examId=
// Returns full CBSE report card data for a single student + exam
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

  // Role check
  const allowedRoles = ["TENANT_ADMIN", "PROFESSOR", "SUPER_ADMIN"];
  if (!allowedRoles.includes(session.user.role)) {
    if (session.user.role === "PARENT") {
      const guardianLink = await prisma.guardianStudent.findFirst({
        where: { guardian: { userId: session.user.id }, studentId },
      });
      if (!guardianLink) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  try {
    // Fetch student info
    const student = await prisma.student.findFirst({
      where: { id: studentId, tenantId },
      include: {
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Fetch all marks for this student + exam
    const studentMarks = await prisma.mark.findMany({
      where: { tenantId, studentId, examId },
      include: {
        subject: { select: { id: true, name: true, code: true } },
      },
    });

    if (studentMarks.length === 0) {
      return NextResponse.json({ data: null });
    }

    // For class rank and averages, fetch all marks for classmates in same exam + section
    const classmates = await prisma.student.findMany({
      where: {
        tenantId,
        classId: student.classId,
        sectionId: student.sectionId,
        isActive: true,
        status: "ACTIVE",
      },
      select: { id: true },
    });

    const classmateIds = classmates.map((c) => c.id);

    const allClassMarks = await prisma.mark.findMany({
      where: {
        tenantId,
        examId,
        studentId: { in: classmateIds },
      },
      select: {
        studentId: true,
        subjectId: true,
        marksObtained: true,
        maxMarks: true,
      },
    });

    // Build subject averages
    const subjectTotals: Record<string, { sum: number; count: number }> = {};
    const studentTotals: Record<string, { total: number; max: number }> = {};

    for (const m of allClassMarks) {
      // Subject average
      if (!subjectTotals[m.subjectId]) {
        subjectTotals[m.subjectId] = { sum: 0, count: 0 };
      }
      subjectTotals[m.subjectId].sum += Number(m.marksObtained);
      subjectTotals[m.subjectId].count += 1;

      // Student totals for ranking
      if (!studentTotals[m.studentId]) {
        studentTotals[m.studentId] = { total: 0, max: 0 };
      }
      studentTotals[m.studentId].total += Number(m.marksObtained);
      studentTotals[m.studentId].max += Number(m.maxMarks);
    }

    // Calculate rank
    const percentages = Object.entries(studentTotals).map(([sid, t]) => ({
      studentId: sid,
      pct: t.max > 0 ? (t.total / t.max) * 100 : 0,
    }));
    percentages.sort((a, b) => b.pct - a.pct);

    let rank = 1;
    for (let i = 0; i < percentages.length; i++) {
      if (percentages[i].studentId === studentId) {
        rank = i + 1;
        break;
      }
    }

    // Build marks array
    let totalMarks = 0;
    let maxTotal = 0;

    const marks = studentMarks.map((m) => {
      const obtained = Number(m.marksObtained);
      const max = Number(m.maxMarks);
      const grade = calculateCBSEGrade(obtained, max);
      const gradePoint = getCBSEGradePoint(grade);
      const avg = subjectTotals[m.subjectId]
        ? subjectTotals[m.subjectId].sum / subjectTotals[m.subjectId].count
        : 0;

      totalMarks += obtained;
      maxTotal += max;

      return {
        subjectName: m.subject.name,
        subjectCode: m.subject.code,
        marksObtained: obtained,
        maxMarks: max,
        grade,
        gradePoint,
        classAverage: avg,
      };
    });

    marks.sort((a, b) => a.subjectName.localeCompare(b.subjectName));

    const percentage = maxTotal > 0 ? (totalMarks / maxTotal) * 100 : 0;
    const overallGrade = calculateCBSEGrade(totalMarks, maxTotal);

    // Fetch co-scholastic grades
    const coScholastic = await prisma.coScholasticGrade.findMany({
      where: { tenantId, studentId, examId },
      orderBy: { activity: "asc" },
      select: { activity: true, grade: true, remarks: true },
    });

    // Fetch teacher remark
    const teacherRemarkRecord = await prisma.teacherRemark.findUnique({
      where: { studentId_examId: { studentId, examId } },
      select: { remark: true },
    });

    const data = {
      student: {
        id: student.id,
        name: student.name,
        admissionNumber: student.admissionNumber,
        rollNumber: student.rollNumber,
        className: student.class?.name ?? "—",
        sectionName: student.section?.name ?? "—",
        dateOfBirth: new Date(student.dateOfBirth).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
      },
      marks,
      totalMarks,
      maxTotal,
      percentage,
      overallGrade,
      rank,
      totalStudents: classmateIds.length,
      coScholastic,
      teacherRemark: teacherRemarkRecord?.remark ?? null,
    };

    return NextResponse.json({ data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Report card detail failed:", message);
    return NextResponse.json(
      { error: "Failed to fetch report card", details: message },
      { status: 500 }
    );
  }
}
