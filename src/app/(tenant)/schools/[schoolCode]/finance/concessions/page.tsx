import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import ConcessionsClient from "./_components/ConcessionsClient";

interface Props {
  params: { schoolCode: string };
}

export default async function ConcessionsPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const [concessions, students] = await Promise.all([
    prisma.concession.findMany({
      where: { tenantId },
      include: {
        _count: { select: { studentConcessions: true } },
        studentConcessions: {
          include: {
            student: { select: { id: true, name: true, admissionNumber: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.student.findMany({
      where: { tenantId, status: "ACTIVE" },
      select: { id: true, name: true, admissionNumber: true },
      orderBy: { name: "asc" },
      take: 500,
    }),
  ]);

  const serialized = concessions.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type as "PERCENTAGE" | "FIXED_AMOUNT",
    value: Number(c.value),
    applicableFeeTypes: c.applicableFeeTypes,
    isActive: c.isActive,
    createdAt: c.createdAt.toISOString(),
    studentCount: c._count.studentConcessions,
    students: c.studentConcessions.map((sc) => ({
      id: sc.id,
      studentId: sc.student.id,
      studentName: sc.student.name,
      admissionNumber: sc.student.admissionNumber,
      validFrom: sc.validFrom.toISOString(),
      validTo: sc.validTo?.toISOString() ?? null,
      remarks: sc.remarks,
    })),
  }));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <ConcessionsClient
        concessions={serialized}
        students={students}
        schoolCode={params.schoolCode}
      />
    </div>
  );
}
