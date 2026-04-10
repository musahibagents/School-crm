"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { formatDate } from "@/lib/utils";

interface Leave {
  id: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
  approvalRemarks: string | null;
  createdAt: string;
  applicantName: string;
  applicantRole: string;
  studentName: string | null;
  approvedByName: string | null;
}

interface Props {
  pendingLeaves: Leave[];
  allLeaves: Leave[];
  schoolCode: string;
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

function LeaveTable({
  leaves,
  showActions,
  onAction,
  loadingId,
}: {
  leaves: Leave[];
  showActions: boolean;
  onAction?: (id: string, status: "APPROVED" | "REJECTED") => void;
  loadingId?: string | null;
}) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Applicant Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Student</TableHead>
            <TableHead>Leave Type</TableHead>
            <TableHead>From → To</TableHead>
            <TableHead>Days</TableHead>
            <TableHead>Status</TableHead>
            {showActions && <TableHead>Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {leaves.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={showActions ? 8 : 7}
                className="text-center text-muted-foreground py-8"
              >
                No leave applications found.
              </TableCell>
            </TableRow>
          ) : (
            leaves.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="font-medium">{l.applicantName}</TableCell>
                <TableCell>{l.applicantRole}</TableCell>
                <TableCell>{l.studentName ?? "—"}</TableCell>
                <TableCell>{l.leaveType}</TableCell>
                <TableCell>
                  {formatDate(l.fromDate)} → {formatDate(l.toDate)}
                </TableCell>
                <TableCell>{calcDays(l.fromDate, l.toDate)}</TableCell>
                <TableCell>
                  <Badge className={statusBadge(l.status)}>{l.status}</Badge>
                </TableCell>
                {showActions && (
                  <TableCell>
                    {l.status === "PENDING" && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-green-700 border-green-300 hover:bg-green-50"
                          disabled={loadingId === l.id}
                          onClick={() => onAction?.(l.id, "APPROVED")}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-700 border-red-300 hover:bg-red-50"
                          disabled={loadingId === l.id}
                          onClick={() => onAction?.(l.id, "REJECTED")}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export default function LeaveTabs({ pendingLeaves, allLeaves, schoolCode }: Props) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [pending, setPending] = useState(pendingLeaves);
  const [all, setAll] = useState(allLeaves);

  async function handleAction(id: string, status: "APPROVED" | "REJECTED") {
    setLoadingId(id);
    try {
      const res = await fetch(`/api/v1/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setPending((prev) => prev.filter((l) => l.id !== id));
        setAll((prev) =>
          prev.map((l) => (l.id === id ? { ...l, status } : l))
        );
      }
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <Tabs defaultValue="pending">
      <TabsList>
        <TabsTrigger value="pending">
          Pending Approval ({pending.length})
        </TabsTrigger>
        <TabsTrigger value="all">All Leaves ({all.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="pending" className="mt-4">
        <LeaveTable
          leaves={pending}
          showActions={true}
          onAction={handleAction}
          loadingId={loadingId}
        />
      </TabsContent>
      <TabsContent value="all" className="mt-4">
        <LeaveTable leaves={all} showActions={false} />
      </TabsContent>
    </Tabs>
  );
}
