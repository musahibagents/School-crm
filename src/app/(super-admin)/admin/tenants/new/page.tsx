import { requireRole } from "@/lib/auth-helpers";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import NewTenantForm from "./_components/NewTenantForm";

export const metadata = { title: "Add New School — Super Admin" };

export default async function NewTenantPage() {
  await requireRole(["SUPER_ADMIN"]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Back Link */}
      <Link
        href="/admin/tenants"
        className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Schools
      </Link>

      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">
          Add New School
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Creates a new school tenant with a main branch and admin account.
        </p>
      </div>

      {/* Client Form */}
      <NewTenantForm />
    </div>
  );
}
