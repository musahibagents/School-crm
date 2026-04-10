import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AddFeeStructureForm from "./_components/AddFeeStructureForm";

interface Props {
  params: { schoolCode: string };
}

export default async function NewFeeStructurePage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const [classes, academicYears] = await Promise.all([
    prisma.class.findMany({
      where: { tenantId },
      orderBy: { numericGrade: "asc" },
      select: { id: true, name: true },
    }),
    prisma.academicYear.findMany({
      where: { tenantId },
      orderBy: { startDate: "desc" },
      select: { id: true, name: true, isCurrent: true },
    }),
  ]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Link
        href={`/schools/${params.schoolCode}/finance/fees`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Fees
      </Link>

      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Add Fee Structure</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Create a fee structure for a class or the entire school
        </p>
      </div>

      <AddFeeStructureForm
        classes={classes}
        academicYears={academicYears}
        schoolCode={params.schoolCode}
      />
    </div>
  );
}
