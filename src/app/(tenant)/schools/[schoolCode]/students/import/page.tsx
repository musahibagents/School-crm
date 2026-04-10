import { requireRole } from "@/lib/auth-helpers";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ImportStudentsForm from "./_components/ImportStudentsForm";

interface Props {
  params: { schoolCode: string };
}

export default async function ImportStudentsPage({ params }: Props) {
  await requireRole(["TENANT_ADMIN"]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Link
        href={`/schools/${params.schoolCode}/students`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Students
      </Link>

      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Import Students</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload a CSV or Excel file with student data
        </p>
      </div>

      <ImportStudentsForm schoolCode={params.schoolCode} />
    </div>
  );
}
