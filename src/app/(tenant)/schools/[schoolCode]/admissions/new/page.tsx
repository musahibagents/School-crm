import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AddInquiryForm from "./_components/AddInquiryForm";

interface Props {
  params: { schoolCode: string };
}

export default async function NewAdmissionPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const classes = await prisma.class.findMany({
    where: { tenantId },
    orderBy: { numericGrade: "asc" },
    select: { id: true, name: true, boardType: true },
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Link
        href={`/schools/${params.schoolCode}/admissions`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Admissions
      </Link>

      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">New Admission Inquiry</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Add a new student admission inquiry
        </p>
      </div>

      <AddInquiryForm
        classes={classes}
        schoolCode={params.schoolCode}
      />
    </div>
  );
}
