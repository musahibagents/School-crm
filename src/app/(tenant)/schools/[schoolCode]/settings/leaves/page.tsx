import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import LeavePolicyClient from "./LeavePolicyClient";

interface Props {
  params: { schoolCode: string };
}

const ALL_LEAVE_TYPES = [
  "MEDICAL",
  "CASUAL",
  "PRIVILEGE",
  "MATERNITY",
  "PATERNITY",
  "BEREAVEMENT",
  "UNPAID",
] as const;

export default async function LeavePolicyPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId;

  if (!tenantId) redirect("/login");

  const policies = await prisma.leavePolicy.findMany({
    where: { tenantId },
  });

  // Build a map of existing policies
  const policyMap = new Map(policies.map((p) => [p.leaveType, p]));

  // Ensure all leave types are represented with defaults
  const allPolicies = ALL_LEAVE_TYPES.map((lt) => {
    const existing = policyMap.get(lt);
    return {
      leaveType: lt,
      maxDaysPerYear: existing?.maxDaysPerYear ?? 0,
      carryForward: existing?.carryForward ?? false,
      allowHalfDay: existing?.allowHalfDay ?? false,
    };
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Leave Policy Configuration</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure maximum days, carry forward, and half-day options for each leave type.
        </p>
      </div>
      <LeavePolicyClient
        initialPolicies={allPolicies}
        schoolCode={params.schoolCode}
      />
    </div>
  );
}
