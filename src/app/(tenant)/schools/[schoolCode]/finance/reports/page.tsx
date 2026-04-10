import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatCurrency, cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, IndianRupee, Percent } from "lucide-react";
import MonthlyFeeChart from "./_components/MonthlyFeeChart";
import ExpenseBreakdownChart from "./_components/ExpenseBreakdownChart";

function StatCard({ label, value, icon, iconBg }: { label: string; value: string | number; icon: React.ReactNode; iconBg: string }) {
  return (
    <Card><CardContent className="p-6">
      <div className="flex items-center justify-between">
        <div><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-bold text-foreground mt-1">{value}</p></div>
        <div className={cn("h-12 w-12 rounded-xl flex items-center justify-center", iconBg)}>{icon}</div>
      </div>
    </CardContent></Card>
  );
}

export default async function FinanceReportsPage() {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const [totalFeePayments, totalSalary, totalFeeCount] = await Promise.all([
    prisma.feePayment.findMany({ where: { tenantId, status: "PAID" }, select: { paidAmount: true } }),
    prisma.salarySlip.findMany({ where: { tenantId, status: "PAID" }, select: { netSalary: true } }),
    prisma.feePayment.count({ where: { tenantId } }),
  ]);

  const totalIncome = totalFeePayments.reduce((s, p) => s + Number(p.paidAmount), 0);
  const totalExpenses = totalSalary.reduce((s, p) => s + Number(p.netSalary), 0);
  const netBalance = totalIncome - totalExpenses;
  const paidFeeCount = totalFeePayments.length;
  const collectionRate = totalFeeCount > 0 ? Math.round((paidFeeCount / totalFeeCount) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold font-display text-foreground">Financial Reports</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Income"
          value={formatCurrency(totalIncome)}
          icon={<TrendingUp className="h-6 w-6 text-emerald-600" />}
          iconBg="bg-emerald-100"
        />
        <StatCard
          label="Total Expenses"
          value={formatCurrency(totalExpenses)}
          icon={<TrendingDown className="h-6 w-6 text-red-600" />}
          iconBg="bg-red-100"
        />
        <StatCard
          label="Net Balance"
          value={formatCurrency(netBalance)}
          icon={<IndianRupee className="h-6 w-6 text-blue-600" />}
          iconBg="bg-blue-100"
        />
        <StatCard
          label="Collection Rate"
          value={`${collectionRate}%`}
          icon={<Percent className="h-6 w-6 text-amber-600" />}
          iconBg="bg-amber-100"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MonthlyFeeChart />
        <ExpenseBreakdownChart />
      </div>
    </div>
  );
}
