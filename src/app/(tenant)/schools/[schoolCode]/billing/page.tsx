import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { BillingClient } from "./billing-client";

interface Props {
  params: { schoolCode: string };
}

export default async function BillingPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const { tenantId } = session.user;

  if (!tenantId) redirect("/login");

  const [tenant, subscriptionLogs] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        schoolCode: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        subscriptionExpiresAt: true,
        maxStudents: true,
      },
    }),
    prisma.subscriptionLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        action: true,
        tier: true,
        amount: true,
        notes: true,
        createdAt: true,
      },
    }),
  ]);

  if (!tenant) redirect("/login");

  // Count current students for usage display
  const studentCount = await prisma.student.count({
    where: { tenantId, isActive: true },
  });

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Billing & Subscription
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your subscription plan and view payment history
        </p>
      </div>

      {/* Current plan summary */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500">Current Plan</p>
            <p className="mt-1 text-xl font-semibold text-foreground">
              {tenant.subscriptionTier}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Status</p>
            <span
              className={`mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                tenant.subscriptionStatus === "ACTIVE"
                  ? "bg-green-100 text-green-800"
                  : tenant.subscriptionStatus === "TRIAL"
                  ? "bg-blue-100 text-blue-800"
                  : tenant.subscriptionStatus === "PAST_DUE"
                  ? "bg-yellow-100 text-yellow-800"
                  : "bg-red-100 text-red-800"
              }`}
            >
              {tenant.subscriptionStatus}
            </span>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Expires</p>
            <p className="mt-1 text-sm text-gray-900">
              {tenant.subscriptionExpiresAt
                ? new Date(tenant.subscriptionExpiresAt).toLocaleDateString(
                    "en-IN",
                    { day: "numeric", month: "long", year: "numeric" }
                  )
                : "N/A"}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Students</p>
            <p className="mt-1 text-sm text-gray-900">
              {studentCount.toLocaleString("en-IN")} /{" "}
              {tenant.maxStudents >= 999999
                ? "Unlimited"
                : tenant.maxStudents.toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      </div>

      {/* Client component handles checkout + payment history */}
      <BillingClient
        currentTier={tenant.subscriptionTier}
        currentStatus={tenant.subscriptionStatus}
        schoolCode={tenant.schoolCode}
        tenantName={tenant.name}
        subscriptionLogs={subscriptionLogs.map((log) => ({
          ...log,
          amount: Number(log.amount),
          createdAt: log.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
