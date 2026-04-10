import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatCurrency, cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, Clock, IndianRupee, Play, CheckCheck, Eye, CheckCircle, Briefcase } from "lucide-react";
import SalaryFilters from "./_components/SalaryFilters";

interface Props {
  params: { schoolCode: string };
  searchParams: { month?: string; year?: string };
}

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

const STATUS_BADGE: Record<string, string> = {
  PAID: "bg-green-100 text-green-800 hover:bg-green-100",
  PENDING: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  PROCESSED: "bg-blue-100 text-blue-800 hover:bg-blue-100",
  HOLD: "bg-red-100 text-red-800 hover:bg-red-100",
};

const ROLE_BADGE: Record<string, string> = {
  TENANT_ADMIN: "bg-purple-100 text-purple-800",
  PROFESSOR: "bg-blue-100 text-blue-800",
  SUPPORT_STAFF: "bg-gray-100 text-gray-800",
};

export default async function SalaryPage({ params, searchParams }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const now = new Date();
  const month = parseInt(searchParams.month || String(now.getMonth() + 1));
  const year = parseInt(searchParams.year || String(now.getFullYear()));

  const salarySlips = await prisma.salarySlip.findMany({
    where: { tenantId, month, year },
    include: { staffProfile: { include: { user: true } } },
    orderBy: { staffProfile: { user: { name: "asc" } } },
  });

  const totalStaff = salarySlips.length;
  const pendingCount = salarySlips.filter(s => s.status === "PENDING").length;
  const totalNetSalary = salarySlips.reduce((sum, s) => sum + Number(s.netSalary), 0);
  const processedCount = salarySlips.filter(s => s.status === "PROCESSED" || s.status === "PAID").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold font-display text-foreground">Salary Management</h1>
        <div className="flex items-center gap-3">
          <Button>
            <Play className="h-4 w-4 mr-2" />
            Generate Monthly Salary
          </Button>
          <Button variant="outline">
            <CheckCheck className="h-4 w-4 mr-2" />
            Approve All
          </Button>
        </div>
      </div>

      <SalaryFilters currentMonth={month} currentYear={year} schoolCode={params.schoolCode} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Staff" value={totalStaff} icon={<Users className="h-6 w-6 text-blue-600" />} iconBg="bg-blue-100" />
        <StatCard label="Pending Approval" value={pendingCount} icon={<Clock className="h-6 w-6 text-amber-600" />} iconBg="bg-amber-100" />
        <StatCard label="Total Net Salary" value={formatCurrency(totalNetSalary)} icon={<IndianRupee className="h-6 w-6 text-emerald-600" />} iconBg="bg-emerald-100" />
        <StatCard label="Processed" value={processedCount} icon={<CheckCircle className="h-6 w-6 text-blue-600" />} iconBg="bg-blue-50" />
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {salarySlips.length === 0 ? (
          <div className="p-12 text-center">
            <Briefcase className="h-10 w-10 mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm">No salary slips for this month. Click &apos;Generate Monthly Salary&apos; to create them.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Staff Name</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Basic</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">HRA</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">TA</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">PF Deduction</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Prof Tax</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Net Salary</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {salarySlips.map((slip) => {
                  const allowances = (slip.allowances as Record<string, number>) ?? {};
                  const deductions = (slip.deductions as Record<string, number>) ?? {};
                  const hra = allowances.hra ?? 0;
                  const ta = allowances.ta ?? 0;
                  const pf = deductions.pf ?? 0;
                  const profTax = deductions.professionalTax ?? 0;

                  return (
                    <tr key={slip.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{slip.staffProfile.user.name}</p>
                        <p className="text-xs text-gray-400 font-mono">{slip.staffProfile.employeeCode}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("inline-flex px-2 py-0.5 rounded-full text-xs font-medium", ROLE_BADGE[slip.staffProfile.user.role] ?? "bg-gray-100 text-gray-800")}>
                          {slip.staffProfile.user.role.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700">{formatCurrency(Number(slip.baseSalary))}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{formatCurrency(hra)}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{formatCurrency(ta)}</td>
                      <td className="px-4 py-3 text-right text-red-600">{formatCurrency(pf)}</td>
                      <td className="px-4 py-3 text-right text-red-600">{formatCurrency(profTax)}</td>
                      <td className="px-4 py-3 text-right font-bold text-foreground">{formatCurrency(Number(slip.netSalary))}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={cn("inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold", STATUS_BADGE[slip.status] ?? STATUS_BADGE.PENDING)}>
                          {slip.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="sm" className="h-8 text-xs">
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            View
                          </Button>
                          {slip.status === "PENDING" && (
                            <Button variant="ghost" size="sm" className="h-8 text-xs text-green-700 hover:text-green-800">
                              <CheckCircle className="h-3.5 w-3.5 mr-1" />
                              Approve
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
