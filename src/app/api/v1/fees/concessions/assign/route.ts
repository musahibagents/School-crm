import { NextRequest, NextResponse } from "next/server";
import { getSessionOrNull } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { assignConcessionSchema } from "@/lib/validators/concession";

// POST /api/v1/fees/concessions/assign — assign concession to student
export async function POST(req: NextRequest) {
  const session = await getSessionOrNull();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tenantId = session.user.tenantId;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  if (!["TENANT_ADMIN", "SUPER_ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = assignConcessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { studentId, concessionId, validFrom, validTo, remarks } = parsed.data;

  // Verify student belongs to tenant
  const student = await prisma.student.findFirst({
    where: { id: studentId, tenantId },
  });
  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  // Verify concession belongs to tenant
  const concession = await prisma.concession.findFirst({
    where: { id: concessionId, tenantId },
  });
  if (!concession) {
    return NextResponse.json({ error: "Concession not found" }, { status: 404 });
  }

  // Check for duplicate assignment
  const existing = await prisma.studentConcession.findUnique({
    where: { studentId_concessionId: { studentId, concessionId } },
  });
  if (existing) {
    return NextResponse.json(
      { error: "This concession is already assigned to the student" },
      { status: 409 }
    );
  }

  const assignment = await prisma.studentConcession.create({
    data: {
      studentId,
      concessionId,
      approvedById: session.user.id!,
      validFrom: new Date(validFrom),
      validTo: validTo ? new Date(validTo) : null,
      remarks: remarks || null,
    },
  });

  return NextResponse.json(
    {
      assignment: {
        id: assignment.id,
        studentId: assignment.studentId,
        concessionId: assignment.concessionId,
        concessionName: concession.name,
        concessionType: concession.type,
        concessionValue: Number(concession.value),
        studentName: student.name,
        admissionNumber: student.admissionNumber,
        validFrom: assignment.validFrom.toISOString(),
        validTo: assignment.validTo?.toISOString() ?? null,
        remarks: assignment.remarks,
      },
    },
    { status: 201 }
  );
}

// GET /api/v1/fees/concessions/assign?studentId=xxx — list student concessions
export async function GET(req: NextRequest) {
  const session = await getSessionOrNull();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tenantId = session.user.tenantId;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const studentId = searchParams.get("studentId");

  const where: Record<string, unknown> = {};
  if (studentId) {
    // Verify student belongs to tenant
    const student = await prisma.student.findFirst({
      where: { id: studentId, tenantId },
    });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    where.studentId = studentId;
  }
  // Also filter via concession's tenantId
  where.concession = { tenantId };

  const assignments = await prisma.studentConcession.findMany({
    where,
    include: {
      student: { select: { name: true, admissionNumber: true } },
      concession: { select: { name: true, type: true, value: true, applicableFeeTypes: true } },
    },
    orderBy: { validFrom: "desc" },
  });

  const data = assignments.map((a) => ({
    id: a.id,
    studentId: a.studentId,
    studentName: a.student.name,
    admissionNumber: a.student.admissionNumber,
    concessionId: a.concessionId,
    concessionName: a.concession.name,
    concessionType: a.concession.type,
    concessionValue: Number(a.concession.value),
    applicableFeeTypes: a.concession.applicableFeeTypes,
    validFrom: a.validFrom.toISOString(),
    validTo: a.validTo?.toISOString() ?? null,
    remarks: a.remarks,
  }));

  return NextResponse.json({ assignments: data });
}
