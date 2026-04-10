import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  Building2,
  GraduationCap,
  CreditCard,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Activity,
} from "lucide-react";
import Link from "next/link";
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
import { SubscriptionDistributionChart } from "./_components/DashboardCharts";

const TIER_MRR: Record<string, number> = {
  BASIC: 5000,
  STANDARD: 10000,
  PREMIUM: 20000,
  ENTERPRISE: 50000,
};

function calcTrend(current: number, previous: number) {
  if (previous === 0) return current > 0 ? { pct: "+100%", up: true } : { pct: "0%", up: true };
  const change = ((current - previous) / previous) * 100;
  const sign = change >= 0 ? "+" : "";
  return { pct: `${sign}${change.toFixed(1)}%`, up: change >= 0 };
}

export default async function SuperAdminDashboard() {
  await requireRole(["SUPER_ADMIN"]);

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [
    totalSchools,
    totalStudents,
    activeSubscriptions,
    basicCount,
    standardCount,
    premiumCount,
    enterpriseCount,
    // Previous period counts (schools/students that existed 30 days ago)
    prevSchools,
    prevStudents,
    prevActiveSubscriptions,
    prevBasic,
    prevStandard,
    prevPremium,
    prevEnterprise,
    recentTenants,
    recentLogs,
  ] = await Promise.all([
    prisma.tenant.count(),
    prisma.student.count({ where: { isActive: true } }),
    prisma.tenant.count({ where: { subscriptionStatus: "ACTIVE" } }),
    prisma.tenant.count({ where: { subscriptionTier: "BASIC", subscriptionStatus: "ACTIVE" } }),
    prisma.tenant.count({ where: { subscriptionTier: "STANDARD", subscriptionStatus: "ACTIVE" } }),
    prisma.tenant.count({ where: { subscriptionTier: "PREMIUM", subscriptionStatus: "ACTIVE" } }),
    prisma.tenant.count({ where: { subscriptionTier: "ENTERPRISE", subscriptionStatus: "ACTIVE" } }),
    // 30-day-ago snapshots: count records created before that cutoff
    prisma.tenant.count({ where: { createdAt: { lt: thirtyDaysAgo } } }),
    prisma.student.count({ where: { isActive: true, createdAt: { lt: thirtyDaysAgo } } }),
    prisma.tenant.count({ where: { subscriptionStatus: "ACTIVE", createdAt: { lt: thirtyDaysAgo } } }),
    prisma.tenant.count({ where: { subscriptionTier: "BASIC", subscriptionStatus: "ACTIVE", createdAt: { lt: thirtyDaysAgo } } }),
    prisma.tenant.count({ where: { subscriptionTier: "STANDARD", subscriptionStatus: "ACTIVE", createdAt: { lt: thirtyDaysAgo } } }),
    prisma.tenant.count({ where: { subscriptionTier: "PREMIUM", subscriptionStatus: "ACTIVE", createdAt: { lt: thirtyDaysAgo } } }),
    prisma.tenant.count({ where: { subscriptionTier: "ENTERPRISE", subscriptionStatus: "ACTIVE", createdAt: { lt: thirtyDaysAgo } } }),
    prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        createdAt: true,
      },
    }),
    prisma.subscriptionLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        action: true,
        tier: true,
        createdAt: true,
        tenant: { select: { name: true } },
      },
    }),
  ]);

  const monthlyRevenue =
    basicCount * TIER_MRR.BASIC +
    standardCount * TIER_MRR.STANDARD +
    premiumCount * TIER_MRR.PREMIUM +
    enterpriseCount * TIER_MRR.ENTERPRISE;

  const prevRevenue =
    prevBasic * TIER_MRR.BASIC +
    prevStandard * TIER_MRR.STANDARD +
    prevPremium * TIER_MRR.PREMIUM +
    prevEnterprise * TIER_MRR.ENTERPRISE;

  const schoolsTrend = calcTrend(totalSchools, prevSchools);
  const studentsTrend = calcTrend(totalStudents, prevStudents);
  const subsTrend = calcTrend(activeSubscriptions, prevActiveSubscriptions);
  const revenueTrend = calcTrend(monthlyRevenue, prevRevenue);

  const tierDistribution = [
    { name: "Basic", value: basicCount, color: "#9ca3af" },
    { name: "Standard", value: standardCount, color: "#3b82f6" },
    { name: "Premium", value: premiumCount, color: "#8b5cf6" },
    { name: "Enterprise", value: enterpriseCount, color: "#f59e0b" },
  ];

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">
          Platform Overview
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Key metrics across all school tenants
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Total Schools"
          value={totalSchools.toLocaleString("en-IN")}
          icon={<Building2 className="h-5 w-5" />}
          iconBg="bg-indigo-100 text-indigo-600"
          trend={schoolsTrend.pct}
          trendUp={schoolsTrend.up}
        />
        <StatCard
          label="Total Students"
          value={totalStudents.toLocaleString("en-IN")}
          icon={<GraduationCap className="h-5 w-5" />}
          iconBg="bg-emerald-100 text-emerald-600"
          trend={studentsTrend.pct}
          trendUp={studentsTrend.up}
        />
        <StatCard
          label="Active Subscriptions"
          value={activeSubscriptions.toLocaleString("en-IN")}
          icon={<CreditCard className="h-5 w-5" />}
          iconBg="bg-amber-100 text-amber-600"
          trend={subsTrend.pct}
          trendUp={subsTrend.up}
        />
        <StatCard
          label="Monthly Revenue"
          value={formatCurrency(monthlyRevenue)}
          icon={<TrendingUp className="h-5 w-5" />}
          iconBg="bg-purple-100 text-purple-600"
          trend={revenueTrend.pct}
          trendUp={revenueTrend.up}
        />
      </div>

      {/* Middle Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Schools */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-semibold">Recent Schools</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/tenants" className="text-sm text-muted-foreground">
                View all
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentTenants.map((t) => (
                  <TableRow key={t.id} className="even:bg-muted/50">
                    <TableCell className="font-medium">
                      <Link
                        href={`/admin/tenants/${t.id}`}
                        className="hover:text-primary transition-colors"
                      >
                        {t.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <TierBadge tier={t.subscriptionTier} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.subscriptionStatus} />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground text-sm">
                      {formatDate(t.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
                {recentTenants.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      No schools registered yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Subscription Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Subscription Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SubscriptionDistributionChart data={tierDistribution} />
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Activity className="h-4 w-4 text-muted-foreground" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No subscription activity yet.
            </p>
          ) : (
            <div className="space-y-0">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-4 py-3 border-l-2 border-indigo-200 pl-4 relative"
                >
                  <div className="absolute -left-[5px] top-4 h-2 w-2 rounded-full bg-indigo-500" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground">
                      <span className="font-medium">{log.tenant.name}</span>
                      {" "}
                      <span className="text-muted-foreground">{log.action}</span>
                      {" "}
                      <TierBadge tier={log.tier} />
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatDate(log.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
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
  trend,
  trendUp,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  iconBg: string;
  trend: string;
  trendUp: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className={`p-2.5 rounded-lg ${iconBg}`}>{icon}</div>
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-medium ${
              trendUp ? "text-emerald-600" : "text-red-600"
            }`}
          >
            {trendUp ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <ArrowDownRight className="h-3 w-3" />
            )}
            {trend} from last month
          </span>
        </div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-sm font-medium text-muted-foreground mt-1">{label}</p>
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
    <Badge className={map[tier] ?? "bg-zinc-100 text-zinc-700"} variant="secondary">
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
    <Badge className={map[status] ?? "bg-zinc-100 text-zinc-500"} variant="secondary">
      {status.replace("_", " ")}
    </Badge>
  );
}
