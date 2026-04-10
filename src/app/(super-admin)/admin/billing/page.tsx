import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate } from "@/lib/utils";
import Link from "next/link";
import {
  TrendingUp,
  CreditCard,
  Building2,
  AlertTriangle,
  Eye,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import BillingCharts from "./_components/BillingCharts";

export const metadata = { title: "Billing & Revenue — Super Admin" };

const TIER_MRR: Record<string, number> = {
  BASIC: 5000,
  STANDARD: 10000,
  PREMIUM: 20000,
  ENTERPRISE: 50000,
};

export default async function BillingPage() {
  await requireRole(["SUPER_ADMIN"]);

  const tenants = await prisma.tenant.findMany({
    orderBy: [
      { subscriptionStatus: "asc" },
      { subscriptionTier: "asc" },
      { name: "asc" },
    ],
    select: {
      id: true,
      name: true,
      schoolCode: true,
      subscriptionTier: true,
      subscriptionStatus: true,
      createdAt: true,
      _count: { select: { students: true } },
    },
  });

  const activeTenants = tenants.filter((t) =>
    ["ACTIVE", "PAST_DUE"].includes(t.subscriptionStatus)
  );

  const mrr = activeTenants.reduce(
    (sum, t) => sum + (TIER_MRR[t.subscriptionTier] ?? 0),
    0
  );

  const avgRevenue =
    activeTenants.length > 0 ? Math.round(mrr / activeTenants.length) : 0;

  const pastDueTenants = tenants.filter(
    (t) => t.subscriptionStatus === "PAST_DUE"
  );

  // Tier breakdown for pie chart
  const tierRevenue = activeTenants.reduce<
    Record<string, { count: number; revenue: number }>
  >((acc, t) => {
    if (!acc[t.subscriptionTier])
      acc[t.subscriptionTier] = { count: 0, revenue: 0 };
    acc[t.subscriptionTier].count++;
    acc[t.subscriptionTier].revenue += TIER_MRR[t.subscriptionTier] ?? 0;
    return acc;
  }, {});

  const TIER_COLORS: Record<string, string> = {
    BASIC: "#9ca3af",
    STANDARD: "#3b82f6",
    PREMIUM: "#8b5cf6",
    ENTERPRISE: "#f59e0b",
  };

  const tierPieData = Object.entries(tierRevenue).map(([tier, data]) => ({
    name: tier,
    value: data.count,
    color: TIER_COLORS[tier] ?? "#9ca3af",
    revenue: data.revenue,
  }));

  // Monthly MRR trend (last 6 months)
  const monthlyMRRData: { month: string; mrr: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const label = d.toLocaleDateString("en-IN", {
      month: "short",
      year: "2-digit",
    });
    const cutoff = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const activeByCutoff = tenants.filter(
      (t) =>
        new Date(t.createdAt) < cutoff &&
        ["ACTIVE", "PAST_DUE"].includes(t.subscriptionStatus)
    );
    const monthMrr = activeByCutoff.reduce(
      (sum, t) => sum + (TIER_MRR[t.subscriptionTier] ?? 0),
      0
    );
    monthlyMRRData.push({ month: label, mrr: monthMrr });
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">
          Billing & Revenue
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Monitor subscription revenue across tenants
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <StatCard
          label="Total MRR"
          value={formatCurrency(mrr)}
          icon={<TrendingUp className="h-5 w-5" />}
          iconBg="bg-indigo-100 text-indigo-600"
        />
        <StatCard
          label="Active Subscriptions"
          value={activeTenants.length}
          icon={<CreditCard className="h-5 w-5" />}
          iconBg="bg-emerald-100 text-emerald-600"
        />
        <StatCard
          label="Avg Revenue / School"
          value={formatCurrency(avgRevenue)}
          icon={<Building2 className="h-5 w-5" />}
          iconBg="bg-amber-100 text-amber-600"
        />
      </div>

      {/* Past Due Alert */}
      {pastDueTenants.length > 0 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">
                  {pastDueTenants.length} school
                  {pastDueTenants.length !== 1 ? "s" : ""} with overdue payments
                </p>
                <p className="text-xs text-amber-600 mt-0.5">
                  These schools need to clear their dues to avoid suspension.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts */}
      <BillingCharts tierPieData={tierPieData} monthlyMRRData={monthlyMRRData} />

      {/* Revenue Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">
            All Schools — Billing Summary
          </CardTitle>
          <span className="text-xs text-muted-foreground">
            {tenants.length} schools total
          </span>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Monthly Value</TableHead>
                <TableHead>Since</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="text-center text-muted-foreground py-12"
                  >
                    No schools registered yet.
                  </TableCell>
                </TableRow>
              ) : (
                tenants.map((t) => {
                  const isPastDue = t.subscriptionStatus === "PAST_DUE";
                  const isActive =
                    t.subscriptionStatus === "ACTIVE" || isPastDue;
                  const monthlyValue = isActive
                    ? (TIER_MRR[t.subscriptionTier] ?? 0)
                    : 0;
                  return (
                    <TableRow
                      key={t.id}
                      className={isPastDue ? "bg-amber-50/50" : "hover:bg-muted/50"}
                    >
                      <TableCell className="font-medium">
                        {t.name}
                        {isPastDue && (
                          <span className="ml-2 text-xs text-amber-600 font-medium">
                            Overdue
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <code className="bg-muted text-muted-foreground px-1.5 py-0.5 rounded text-xs font-mono">
                          {t.schoolCode}
                        </code>
                      </TableCell>
                      <TableCell>
                        <TierBadge tier={t.subscriptionTier} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={t.subscriptionStatus} />
                      </TableCell>
                      <TableCell className="text-right">
                        {t._count.students.toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {monthlyValue > 0 ? (
                          <span
                            className={
                              isPastDue ? "text-amber-600" : "text-green-700"
                            }
                          >
                            {formatCurrency(monthlyValue)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                        {formatDate(t.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" asChild>
                          <Link href={`/admin/tenants/${t.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  iconBg,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
          </div>
          <div
            className={`h-12 w-12 rounded-xl flex items-center justify-center ${iconBg}`}
          >
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TierBadge({ tier }: { tier: string }) {
  const map: Record<string, string> = {
    BASIC: "bg-zinc-100 text-zinc-700",
    STANDARD: "bg-blue-100 text-blue-800",
    PREMIUM: "bg-purple-100 text-purple-800",
    ENTERPRISE: "bg-amber-100 text-amber-800",
  };
  return (
    <Badge
      className={map[tier] ?? "bg-zinc-100 text-zinc-700"}
      variant="secondary"
    >
      {tier}
    </Badge>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-800",
    TRIAL: "bg-amber-100 text-amber-800",
    PAST_DUE: "bg-orange-100 text-orange-800",
    SUSPENDED: "bg-red-100 text-red-800",
    CANCELLED: "bg-zinc-100 text-zinc-500",
  };
  return (
    <Badge
      className={map[status] ?? "bg-zinc-100 text-zinc-500"}
      variant="secondary"
    >
      {status.replace("_", " ")}
    </Badge>
  );
}
