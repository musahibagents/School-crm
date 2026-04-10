import { requireRole } from "@/lib/auth-helpers";
import AddStaffForm from "./_components/AddStaffForm";

interface Props {
  params: { schoolCode: string };
}

export default async function AddStaffPage({ params }: Props) {
  await requireRole(["TENANT_ADMIN"]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold font-display text-foreground">
        Add Staff Member
      </h1>
      <AddStaffForm schoolCode={params.schoolCode} />
    </div>
  );
}
