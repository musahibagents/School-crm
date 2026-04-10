import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { Shield } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface Props {
  params: Promise<{ schoolCode: string }>;
}

// READ-ONLY -- no delete/edit controls (legal audit trail)
export default async function MarksAuditPage({ params }: Props) {
  await params;
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where: { tenantId, entityType: "Mark" },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.auditLog.count({ where: { tenantId, entityType: "Mark" } }),
  ]);

  // Resolve user names
  const userIds = Array.from(new Set(logs.map((l) => l.userId).filter(Boolean))) as string[];
  const users =
    userIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true },
        })
      : [];
  const userMap = new Map(users.map((u) => [u.id, u.name]));

  // Resolve mark details (student, subject, exam)
  const markIds = logs.map((l) => l.entityId).filter(Boolean) as string[];
  const marks =
    markIds.length > 0
      ? await prisma.mark.findMany({
          where: { id: { in: markIds }, tenantId },
          include: {
            student: { select: { name: true } },
            subject: { select: { name: true } },
            exam: { select: { name: true } },
          },
        })
      : [];
  const markMap = new Map(marks.map((m) => [m.id, m]));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="h-7 w-7 text-muted-foreground" />
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">
            Marks Audit Trail
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Immutable record of all mark entries and changes ({total} total entries)
          </p>
        </div>
      </div>

      {/* Legal notice */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <p className="font-semibold">Append-only legal record</p>
        <p className="mt-0.5">
          This audit trail is maintained for regulatory compliance. Schools face
          legal liability for grade tampering. Entries cannot be deleted or edited.
        </p>
      </div>

      {logs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Shield className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No audit log entries found.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Exam</TableHead>
                  <TableHead>Changed By</TableHead>
                  <TableHead>Old Value</TableHead>
                  <TableHead>New Value</TableHead>
                  <TableHead>IP Address</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const oldData = log.oldData as any;
                  const newData = log.newData as any;
                  const mark = log.entityId ? markMap.get(log.entityId) : undefined;
                  const isUpdate = log.action === "mark.updated";

                  return (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={isUpdate ? "secondary" : "default"}>
                          {isUpdate ? "Updated" : "Created"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {mark?.student?.name || "-"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {mark?.subject?.name || "-"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {mark?.exam?.name || "-"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {log.userId ? userMap.get(log.userId) || "Unknown" : "System"}
                      </TableCell>
                      <TableCell className="text-sm font-mono">
                        {oldData
                          ? `${oldData.marksObtained}/${oldData.maxMarks} (${oldData.grade || "-"})`
                          : "-"}
                      </TableCell>
                      <TableCell className="text-sm font-mono">
                        {newData
                          ? `${newData.marksObtained}/${newData.maxMarks} (${newData.grade || "-"})`
                          : "-"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {log.ipAddress || "-"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
