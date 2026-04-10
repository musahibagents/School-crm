import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Wallet, CircleDollarSign, Clock, AlertTriangle, Plus } from "lucide-react";
import Link from "next/link";
import FeeFilters from "./_components/FeeFilters";
import FeeTable from "./_components/FeeTable";

interface Props {
  params: { schoolCode: string };
  searchParams: { search?: string; status?: string };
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
  OVERDUE: "bg-red-100 text-red-800 hover:bg-red-100",
  PARTIAL: "bg-blue-100 text-blue-800 hover:bg-blue-100",
};

export default async function FeesPage({ params, searchParams }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const [feePayments, feeStructures] = await Promise.all([
    prisma.feePayment.findMany({
      where: { tenantId },
      include: { student: { include: { class: true } }, feeStructure: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.feeStructure.findMany({ where: { tenantId } }),
  ]);

  const totalExpected = feePayments.reduce((sum, fp) => sum + Number(fp.totalAmount), 0);
  const totalCollected = feePayments.filter(fp => fp.status === "PAID").reduce((sum, fp) => sum + Number(fp.paidAmount), 0);
  const totalPending = feePayments.filter(fp => fp.status === "PENDING").reduce((sum, fp) => sum + Number(fp.totalAmount) - Number(fp.paidAmount), 0);
  const overdueCount = feePayments.filter(fp => fp.status === "OVERDUE").length;

  const search = (searchParams.search ?? "").toLowerCase();
  const statusFilter = searchParams.status ?? "ALL";

  const filtered = feePayments.filter(fp => {
    if (statusFilter !== "ALL" && fp.status !== statusFilter) return false;
    if (search && !fp.student.name.toLowerCase().includes(search) && !fp.feeStructure.name.toLowerCase().includes(search)) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">Fee Management</h1>
        <Button asChild>
          <Link href={`/schools/${params.schoolCode}/finance/fees/new`}>
            <Plus className="h-4 w-4 mr-2" />
            Add Fee Structure
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Expected" value={formatCurrency(totalExpected)} icon={<Wallet className="h-6 w-6 text-blue-600" />} iconBg="bg-blue-100" />
        <StatCard label="Collected" value={formatCurrency(totalCollected)} icon={<CircleDollarSign className="h-6 w-6 text-emerald-600" />} iconBg="bg-emerald-100" />
        <StatCard label="Pending" value={formatCurrency(totalPending)} icon={<Clock className="h-6 w-6 text-amber-600" />} iconBg="bg-amber-100" />
        <StatCard label="Overdue" value={overdueCount} icon={<AlertTriangle className="h-6 w-6 text-red-600" />} iconBg="bg-red-100" />
      </div>

      <FeeFilters currentSearch={search} currentStatus={statusFilter} schoolCode={params.schoolCode} />

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Wallet className="h-10 w-10 mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm">No fee records found</p>
          </div>
        ) : (
          <FeeTable payments={filtered.map(fp => ({
            id: fp.id,
            status: fp.status,
            totalAmount: Number(fp.totalAmount),
            paidAmount: Number(fp.paidAmount),
            dueDate: fp.dueDate.toISOString(),
            paymentDate: fp.paymentDate?.toISOString() ?? null,
            student: { name: fp.student.name, class: fp.student.class },
            feeStructure: { name: fp.feeStructure.name },
          }))} />
        )}
      </div>
    </div>
  );
}
