import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import LeaveTabs from "./_components/LeaveTabs";
import ApplyLeaveDialog from "./_components/ApplyLeaveDialog";
import LeaveCalendar from "./_components/LeaveCalendar";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Props {
  params: { schoolCode: string };
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-800 hover:bg-amber-100",
    APPROVED: "bg-green-100 text-green-800 hover:bg-green-100",
    REJECTED: "bg-red-100 text-red-800 hover:bg-red-100",
    CANCELLED: "bg-zinc-100 text-zinc-600 hover:bg-zinc-100",
  };
  return map[status] ?? "";
}

function calcDays(from: string, to: string): number {
  const diff = new Date(to).getTime() - new Date(from).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24)) + 1;
}

export default async function LeavesPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"]);
  const tenantId = session.user.tenantId!;
  const role = session.user.role;
  const userId = session.user.id!;

  if (!tenantId) redirect("/login");

  const isAdmin = role === "TENANT_ADMIN";

  const leaves = await prisma.leaveApplication.findMany({
    where: {
      tenantId,
      ...(isAdmin ? {} : { applicantId: userId }),
    },
    include: {
      applicant: true,
      student: true,
      approvedBy: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const serializedLeaves = leaves.map((l) => ({
    id: l.id,
    leaveType: l.leaveType,
    fromDate: l.fromDate.toISOString().split("T")[0]!,
    toDate: l.toDate.toISOString().split("T")[0]!,
    reason: l.reason,
    status: l.status,
    isHalfDay: l.isHalfDay ?? false,
    approvalRemarks: l.approvalRemarks ?? null,
    createdAt: l.createdAt.toISOString(),
    applicantName: l.applicant.name,
    applicantRole: l.applicant.role,
    studentName: l.student?.name ?? null,
    approvedByName: l.approvedBy?.name ?? null,
  }));

  // Approved leaves for calendar view
  const calendarLeaves = serializedLeaves
    .filter((l) => l.status === "APPROVED")
    .map((l) => ({
      id: l.id,
      applicantName: l.applicantName,
      applicantRole: l.applicantRole,
      leaveType: l.leaveType,
      fromDate: l.fromDate,
      toDate: l.toDate,
      isHalfDay: l.isHalfDay,
    }));

  const pendingLeaves = serializedLeaves.filter((l) => l.status === "PENDING");
  const allLeaves = serializedLeaves;

  if (isAdmin) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold font-display text-foreground">Leave Management</h1>
        <LeaveCalendar leaves={calendarLeaves} />
        <LeaveTabs
          pendingLeaves={pendingLeaves}
          allLeaves={allLeaves}
          schoolCode={params.schoolCode}
        />
      </div>
    );
  }

  // PROFESSOR / SUPPORT_STAFF view
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">My Leaves</h1>
        <ApplyLeaveDialog schoolCode={params.schoolCode} />
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Leave Type</TableHead>
              <TableHead>From → To</TableHead>
              <TableHead>Days</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Applied Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {serializedLeaves.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  No leave applications yet.
                </TableCell>
              </TableRow>
            ) : (
              serializedLeaves.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="font-medium">{l.leaveType}</TableCell>
                  <TableCell>
                    {formatDate(l.fromDate)} → {formatDate(l.toDate)}
                  </TableCell>
                  <TableCell>{calcDays(l.fromDate, l.toDate)}</TableCell>
                  <TableCell>
                    <Badge className={statusBadge(l.status)}>{l.status}</Badge>
                  </TableCell>
                  <TableCell>{formatDate(l.createdAt)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
