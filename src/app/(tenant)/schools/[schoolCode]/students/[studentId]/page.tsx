import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDate, formatCurrency, getInitials, calculateGrade, getGradeColor } from "@/lib/utils";
import StudentTabs from "./_components/StudentTabs";

interface Props {
  params: { schoolCode: string; studentId: string };
}

export default async function StudentDetailPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const student = await prisma.student.findFirst({
    where: { id: params.studentId, tenantId },
    include: {
      class: true,
      section: true,
      attendances: { take: 30, orderBy: { date: "desc" } },
      marks: {
        include: { exam: true, subject: true },
        take: 20,
        orderBy: { exam: { startDate: "desc" } },
      },
      feePayments: {
        include: { feeStructure: true },
        take: 20,
        orderBy: { dueDate: "desc" },
      },
      guardianStudents: {
        include: { guardian: { include: { user: true } } },
      },
    },
  });

  if (!student) notFound();

  const schoolCode = params.schoolCode;

  // Compute attendance stats
  const presentCount = student.attendances.filter((a) => a.status === "PRESENT").length;
  const absentCount = student.attendances.filter((a) => a.status === "ABSENT").length;
  const totalDays = student.attendances.filter((a) => a.status !== "HOLIDAY").length;
  const attendancePct = totalDays > 0 ? Math.round((presentCount / totalDays) * 100) : 0;

  // Serialize data for client component
  const tabsData = {
    student: {
      dateOfBirth: student.dateOfBirth?.toISOString() ?? null,
      gender: student.gender,
      bloodGroup: student.bloodGroup,
      address: student.address,
      city: student.city,
      pincode: student.pincode,
    },
    guardians: student.guardianStudents.map((gs) => ({
      id: gs.id,
      relationship: gs.relationship,
      isPrimary: gs.isPrimary,
      name: gs.guardian.user.name,
      phone: gs.guardian.user.phone,
      email: gs.guardian.user.email,
    })),
    attendance: {
      presentCount,
      absentCount,
      percentage: attendancePct,
      records: student.attendances.map((a) => ({
        id: a.id,
        date: a.date.toISOString(),
        status: a.status,
      })),
    },
    marks: student.marks.map((m) => ({
      id: m.id,
      examName: m.exam.name,
      subjectName: m.subject.name,
      marksObtained: Number(m.marksObtained),
      maxMarks: Number(m.subject.maxMarks),
      grade: m.grade,
    })),
    fees: student.feePayments.map((f) => ({
      id: f.id,
      feeType: f.feeStructure?.name ?? "Fee",
      amount: Number(f.amount),
      status: f.status,
      dueDate: f.dueDate.toISOString(),
    })),
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Back link */}
      <Link
        href={`/schools/${schoolCode}/students`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Students
      </Link>

      {/* Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xl shrink-0">
              {getInitials(student.name)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold font-display text-foreground">
                  {student.name}
                </h1>
                <Badge
                  className={cn(
                    student.isActive
                      ? "bg-green-100 text-green-800 hover:bg-green-100"
                      : "bg-red-100 text-red-800 hover:bg-red-100"
                  )}
                >
                  {student.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 mt-2 text-sm text-muted-foreground">
                <span>Admission No: <strong className="font-mono text-foreground">{student.admissionNumber}</strong></span>
                <span>
                  Class: <strong className="text-foreground">
                    {student.class?.name ?? "\u2014"}{student.section ? ` - ${student.section.name}` : ""}
                  </strong>
                </span>
              </div>
            </div>
            <Button variant="outline" asChild>
              <Link href={`/schools/${schoolCode}/students/${student.id}/edit`}>
                <Pencil className="h-4 w-4 mr-2" />
                Edit
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <StudentTabs data={tabsData} />
    </div>
  );
}
