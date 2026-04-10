import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate } from "@/lib/utils";
import Link from "next/link";
import { Wallet, AlertCircle, Download } from "lucide-react";
import { PayButton } from "./_components/PayButton";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

const STATUS_CONFIG: Record<string, { label: string; badge: string }> = {
  PAID: { label: "Paid", badge: "bg-green-100 text-green-800" },
  PENDING: { label: "Pending", badge: "bg-amber-100 text-amber-800" },
  OVERDUE: { label: "Overdue", badge: "bg-red-100 text-red-800" },
  PARTIAL: { label: "Partial", badge: "bg-blue-100 text-blue-800" },
  WAIVED: { label: "Waived", badge: "bg-zinc-100 text-zinc-600" },
};

interface PageProps {
  params: Promise<{ schoolCode: string }>;
  searchParams: Promise<{ child?: string }>;
}

export default async function FeesPage({ params, searchParams }: PageProps) {
  const { schoolCode } = await params;
  const resolvedSearchParams = await searchParams;
  const session = await requireRole(["PARENT"]);
  const userId = session.user.id!;
  const tenantId = session.user.tenantId!;

  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId },
    include: {
      guardianStudents: {
        where: { student: { isActive: true, tenantId } },
        include: {
          student: {
            include: {
              class: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
        },
        orderBy: { isPrimary: "desc" },
      },
    },
  });

  const allChildren = (guardianProfile?.guardianStudents ?? []).map((gs) => ({
    id: gs.student.id,
    name: gs.student.name,
    admissionNumber: gs.student.admissionNumber,
    className: [gs.student.class?.name, gs.student.section?.name].filter(Boolean).join(" "),
  }));

  if (allChildren.length === 0) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Fee Payments</h1>
          <p className="text-sm text-muted-foreground mt-1">View fee status and payment history</p>
        </div>
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-6 text-center">
            <p className="text-sm text-amber-700">No children linked to your account.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const selectedChildId = resolvedSearchParams.child ?? allChildren[0].id;
  const selectedChild = allChildren.find((c) => c.id === selectedChildId) ?? allChildren[0];

  const fees = await prisma.feePayment.findMany({
    where: { studentId: selectedChild.id, tenantId },
    include: {
      feeStructure: {
        select: {
          name: true,
          feeType: true,
          frequency: true,
          academicYear: { select: { name: true } },
        },
      },
    },
    orderBy: [{ dueDate: "asc" }],
  });

  const now = new Date();
  const totalInvoiced = fees.reduce((s, f) => s + Number(f.totalAmount), 0);
  const totalPaid = fees.filter((f) => f.status === "PAID").reduce((s, f) => s + Number(f.paidAmount), 0);
  const outstanding = fees
    .filter((f) => f.status !== "PAID" && f.status !== "WAIVED")
    .reduce((s, f) => s + Number(f.totalAmount) - Number(f.paidAmount), 0);
  const overdueCount = fees.filter(
    (f) => f.status !== "PAID" && f.status !== "WAIVED" && f.dueDate < now
  ).length;
  const nextDue = fees
    .filter((f) => f.status === "PENDING" && f.dueDate >= now)
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Page Header ─────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Fee Payments</h1>
          <p className="text-sm text-muted-foreground mt-1">View fee details and download receipts</p>
        </div>
      </div>

      {/* ── Child Selector ──────────────────────────── */}
      {allChildren.length > 1 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Select Child:</span>
              <div className="flex flex-wrap gap-2">
                {allChildren.map((child) => (
                  <Button
                    key={child.id}
                    variant={child.id === selectedChild.id ? "default" : "outline"}
                    size="sm"
                    asChild
                  >
                    <Link href={`?child=${child.id}`}>
                      {child.name} ({child.className})
                    </Link>
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Summary Cards ───────────────────────────── */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">{selectedChild.name}</h2>
              {selectedChild.className && (
                <p className="text-xs text-muted-foreground">
                  {selectedChild.className} &bull; {selectedChild.admissionNumber}
                </p>
              )}
            </div>
            {overdueCount > 0 && (
              <Badge className="bg-red-100 text-red-800">
                <AlertCircle className="h-3.5 w-3.5 mr-1" />
                {overdueCount} overdue
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-muted rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground mb-0.5">Total Invoiced</p>
              <p className="text-lg font-bold text-foreground">{formatCurrency(totalInvoiced)}</p>
            </div>
            <div className="bg-green-50 rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground mb-0.5">Total Paid</p>
              <p className="text-lg font-bold text-green-600">{formatCurrency(totalPaid)}</p>
            </div>
            <div className={`rounded-lg p-3 text-center ${outstanding > 0 ? "bg-red-50" : "bg-muted"}`}>
              <p className="text-xs text-muted-foreground mb-0.5">Outstanding</p>
              <p className={`text-lg font-bold ${outstanding > 0 ? "text-red-600" : "text-foreground"}`}>
                {formatCurrency(outstanding)}
              </p>
            </div>
            <div className="bg-blue-50 rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground mb-0.5">Next Due</p>
              <p className="text-sm font-bold text-blue-700">
                {nextDue ? formatDate(nextDue.dueDate) : "—"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Payment History ──────────────────────────── */}
      {fees.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
            <Wallet className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold text-foreground">No Fee Records</h3>
          <p className="text-sm text-muted-foreground mt-1">No fee records found for this child.</p>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="px-5 py-3 border-b border-border bg-muted">
            <h3 className="text-sm font-semibold text-foreground">Payment History</h3>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fee Head</TableHead>
                  <TableHead className="hidden md:table-cell">Due Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right hidden md:table-cell">Paid</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center">Receipt</TableHead>
                  <TableHead className="text-center">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fees.map((fee) => {
                  const cfg = STATUS_CONFIG[fee.status] ?? STATUS_CONFIG.PENDING;
                  const isOverdue = fee.status !== "PAID" && fee.status !== "WAIVED" && fee.dueDate < now;

                  return (
                    <TableRow
                      key={fee.id}
                      className={isOverdue ? "border-l-4 border-l-red-400" : ""}
                    >
                      <TableCell>
                        <p className="font-medium text-foreground">{fee.feeStructure.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {fee.feeStructure.feeType.replace(/_/g, " ")} &bull; {fee.feeStructure.academicYear.name}
                        </p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className={`text-sm ${isOverdue ? "text-red-600 font-medium" : "text-foreground"}`}>
                          {formatDate(fee.dueDate)}
                        </span>
                        {isOverdue && <p className="text-xs text-red-500">Overdue</p>}
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="font-medium text-foreground">
                          {formatCurrency(Number(fee.totalAmount))}
                        </span>
                        {fee.lateFine && Number(fee.lateFine) > 0 && (
                          <span className="block text-xs text-red-500">
                            +{formatCurrency(Number(fee.lateFine))} late
                          </span>
                        )}
                        {fee.discount && Number(fee.discount) > 0 && (
                          <span className="block text-xs text-green-600">
                            -{formatCurrency(Number(fee.discount))} disc.
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right hidden md:table-cell">
                        <span className="text-foreground">
                          {formatCurrency(Number(fee.paidAmount))}
                        </span>
                        {fee.paymentDate && (
                          <span className="block text-xs text-muted-foreground">
                            {formatDate(fee.paymentDate)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge className={cfg.badge}>{cfg.label}</Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {fee.status === "PAID" ? (
                          <Button variant="ghost" size="icon" asChild>
                            <a
                              href={`/api/v1/fees/${fee.id}/receipt`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Download className="h-4 w-4" />
                            </a>
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {fee.status !== "PAID" && fee.status !== "WAIVED" ? (
                          <PayButton
                            feePaymentId={fee.id}
                            amount={Number(fee.totalAmount) - Number(fee.paidAmount)}
                            studentName={selectedChild.name}
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
    </div>
  );
}
