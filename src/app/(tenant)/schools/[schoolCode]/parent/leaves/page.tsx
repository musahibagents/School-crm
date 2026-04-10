import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { LeavesClientWrapper } from "./leaves-client-wrapper";

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  CANCELLED: "bg-zinc-100 text-zinc-600",
};

const STATUS_BORDER: Record<string, string> = {
  PENDING: "border-l-4 border-l-amber-400",
  APPROVED: "border-l-4 border-l-green-400",
  REJECTED: "border-l-4 border-l-red-400",
};

function dayCount(from: Date, to: Date): number {
  return Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000) + 1);
}

interface PageProps {
  params: Promise<{ schoolCode: string }>;
}

export default async function LeavesPage({ params }: PageProps) {
  const { schoolCode } = await params;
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

  const eligibleChildren = (guardianProfile?.guardianStudents ?? [])
    .filter((gs) => gs.canApplyLeave)
    .map((gs) => ({
      id: gs.student.id,
      name: gs.student.name,
      className: [gs.student.class?.name, gs.student.section?.name].filter(Boolean).join(" "),
    }));

  const hasAnyLeavePermission = eligibleChildren.length > 0;

  const allStudentIds = (guardianProfile?.guardianStudents ?? []).map((gs) => gs.studentId);

  const leaves = await prisma.leaveApplication.findMany({
    where: {
      applicantId: userId,
      tenantId,
      ...(allStudentIds.length > 0 ? { studentId: { in: allStudentIds } } : {}),
    },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          admissionNumber: true,
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
      },
      approvedBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Page Header ─────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Leave Applications</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Apply for leave and track application status
          </p>
        </div>
        {hasAnyLeavePermission && (
          <Button asChild>
            <Link href={`/schools/${schoolCode}/parent/leaves/new`}>
              <Plus className="h-4 w-4 mr-2" />
              Apply for Leave
            </Link>
          </Button>
        )}
      </div>

      {/* ── Apply Leave Section ──────────────────────── */}
      {!hasAnyLeavePermission && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4">
            <p className="text-sm text-amber-800">
              You are not authorized to apply leave for your child. Please contact school administration.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ── Leave History ────────────────────────────── */}
      {leaves.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
            <FileText className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold text-foreground">No Leave Applications</h3>
          <p className="text-sm text-muted-foreground mt-1">
            No leave applications yet. Apply for leave when your child needs time off.
          </p>
          {hasAnyLeavePermission && (
            <Button className="mt-4" asChild>
              <Link href={`/schools/${schoolCode}/parent/leaves/new`}>
                <Plus className="h-4 w-4 mr-2" />
                Apply for Leave
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="px-5 py-3 border-b border-border bg-muted">
            <h2 className="text-sm font-semibold text-foreground">Leave History</h2>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Child</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead className="hidden md:table-cell">Reason</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Applied</TableHead>
                  <TableHead className="hidden lg:table-cell">Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaves.map((leave) => {
                  const from = new Date(leave.fromDate);
                  const to = new Date(leave.toDate);
                  const days = dayCount(from, to);
                  const badge = STATUS_BADGE[leave.status] ?? STATUS_BADGE.PENDING;
                  const borderClass = STATUS_BORDER[leave.status] ?? "";
                  const childClass = [leave.student?.class?.name, leave.student?.section?.name]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <TableRow key={leave.id} className={borderClass}>
                      <TableCell>
                        <p className="font-medium text-foreground">{leave.student?.name ?? "—"}</p>
                        {childClass && <p className="text-xs text-muted-foreground">{childClass}</p>}
                      </TableCell>
                      <TableCell className="text-foreground whitespace-nowrap">
                        {leave.leaveType.replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="text-foreground whitespace-nowrap">
                        {formatDate(from)}
                      </TableCell>
                      <TableCell className="text-foreground whitespace-nowrap">
                        {formatDate(to)}
                        <span className="ml-1 text-xs text-muted-foreground">({days}d)</span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell max-w-xs">
                        <span className="text-sm text-muted-foreground line-clamp-2">{leave.reason}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge className={badge}>{leave.status}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground hidden lg:table-cell whitespace-nowrap">
                        {formatDate(leave.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground hidden lg:table-cell max-w-xs">
                        {leave.approvalRemarks ?? "—"}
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
