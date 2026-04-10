import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
import {
  Building2,
  GraduationCap,
  TrendingUp,
  BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import AnalyticsCharts from "./_components/AnalyticsCharts";

export const metadata = { title: "Analytics — Super Admin" };

const TIER_MRR: Record<string, number> = {
  BASIC: 5000,
  STANDARD: 10000,
  PREMIUM: 20000,
  ENTERPRISE: 50000,
};

export default async function AnalyticsPage() {
  await requireRole(["SUPER_ADMIN"]);

  const [
    totalTenants,
    basicCount,
    standardCount,
    premiumCount,
    enterpriseCount,
    totalStudents,
    topSchools,
  ] = await Promise.all([
    prisma.tenant.count(),
    prisma.tenant.count({ where: { subscriptionTier: "BASIC", subscriptionStatus: "ACTIVE" } }),
    prisma.tenant.count({ where: { subscriptionTier: "STANDARD", subscriptionStatus: "ACTIVE" } }),
    prisma.tenant.count({ where: { subscriptionTier: "PREMIUM", subscriptionStatus: "ACTIVE" } }),
    prisma.tenant.count({ where: { subscriptionTier: "ENTERPRISE", subscriptionStatus: "ACTIVE" } }),
    prisma.student.count({ where: { isActive: true } }),
    prisma.tenant.findMany({
      orderBy: { students: { _count: "desc" } },
      take: 10,
      select: {
        id: true,
        name: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        createdAt: true,
        _count: { select: { students: true, users: true, branches: true } },
      },
    }),
  ]);

  const totalRevenue =
    basicCount * TIER_MRR.BASIC +
    standardCount * TIER_MRR.STANDARD +
    premiumCount * TIER_MRR.PREMIUM +
    enterpriseCount * TIER_MRR.ENTERPRISE;

  const activeSchools = basicCount + standardCount + premiumCount + enterpriseCount;
  const avgStudents = activeSchools > 0 ? Math.round(totalStudents / activeSchools) : 0;

  // Tier distribution for pie chart
  const tierPieData = [
    { name: "Basic", value: basicCount, color: "#9ca3af" },
    { name: "Standard", value: standardCount, color: "#3b82f6" },
    { name: "Premium", value: premiumCount, color: "#8b5cf6" },
    { name: "Enterprise", value: enterpriseCount, color: "#f59e0b" },
  ];

  // Monthly signup data (last 12 months)
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
  twelveMonthsAgo.setDate(1);
  twelveMonthsAgo.setHours(0, 0, 0, 0);

  const recentTenants = await prisma.tenant.findMany({
    where: { createdAt: { gte: twelveMonthsAgo } },
    select: { createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  const monthBuckets: Record<string, number> = {};
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthBuckets[key] = 0;
  }
  for (const t of recentTenants) {
    const d = new Date(t.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (key in monthBuckets) monthBuckets[key]++;
  }

  const monthlySignupData = Object.entries(monthBuckets).map(([key, count]) => {
    const [year, month] = key.split("-");
    const label = new Date(Number(year), Number(month) - 1, 1).toLocaleString(
      "en-IN",
      { month: "short", year: "2-digit" }
    );
    return { month: label, signups: count };
  });

  // Student growth (cumulative estimate)
  let cumulative = totalStudents;
  const studentGrowthData = [...monthlySignupData]
    .reverse()
    .map((m) => {
      const point = { month: m.month, students: cumulative };
      cumulative = Math.max(0, cumulative - m.signups * 50);
      return point;
    })
    .reverse();

  // Revenue trend data (monthly)
  const revenueData = monthlySignupData.map((m) => ({
    month: m.month,
    revenue: m.signups * 12000, // avg MRR per new school estimate
  }));

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">
          Platform Analytics
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Cross-platform metrics across all schools
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Schools by Plan"
          value={`${activeSchools} active`}
          detail={`${totalTenants} total`}
          icon={<Building2 className="h-5 w-5" />}
          iconBg="bg-indigo-100 text-indigo-600"
        />
        <StatCard
          label="Avg Students / School"
          value={avgStudents.toLocaleString("en-IN")}
          detail={`${totalStudents.toLocaleString("en-IN")} total`}
          icon={<GraduationCap className="h-5 w-5" />}
          iconBg="bg-emerald-100 text-emerald-600"
        />
        <StatCard
          label="Total Revenue"
          value={formatCurrency(totalRevenue)}
          detail="Monthly recurring"
          icon={<TrendingUp className="h-5 w-5" />}
          iconBg="bg-amber-100 text-amber-600"
        />
        <StatCard
          label="Growth Rate"
          value={`${monthlySignupData[monthlySignupData.length - 1]?.signups ?? 0} new`}
          detail="Schools this month"
          icon={<BarChart3 className="h-5 w-5" />}
          iconBg="bg-purple-100 text-purple-600"
        />
      </div>

      {/* Charts */}
      <AnalyticsCharts
        tierPieData={tierPieData}
        monthlySignupData={monthlySignupData}
        studentGrowthData={studentGrowthData}
        revenueData={revenueData}
      />

      {/* Top Schools Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Top 10 Schools by Student Count
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>School</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Staff</TableHead>
                <TableHead className="text-right">Branches</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topSchools.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center text-muted-foreground py-8"
                  >
                    No schools yet
                  </TableCell>
                </TableRow>
              ) : (
                topSchools.map((school, idx) => (
                  <TableRow key={school.id} className="even:bg-muted/50">
                    <TableCell className="text-muted-foreground font-medium">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="font-medium">
                      {school.name}
                    </TableCell>
                    <TableCell>
                      <TierBadge tier={school.subscriptionTier} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={school.subscriptionStatus} />
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {school._count.students.toLocaleString("en-IN")}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {school._count.users.toLocaleString("en-IN")}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {school._count.branches}
                    </TableCell>
                  </TableRow>
                ))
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
  detail,
  icon,
  iconBg,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  iconBg: string;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center gap-3 mb-3">
          <div className={`p-2.5 rounded-lg ${iconBg}`}>{icon}</div>
          <span className="text-sm font-medium text-muted-foreground">
            {label}
          </span>
        </div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground mt-1">{detail}</p>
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
