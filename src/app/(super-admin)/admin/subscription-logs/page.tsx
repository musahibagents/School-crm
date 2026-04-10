import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatCurrency } from "@/lib/utils";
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
import { ScrollText } from "lucide-react";

export const metadata = { title: "Subscription Logs — Super Admin" };

export default async function SubscriptionLogsPage() {
  await requireRole(["SUPER_ADMIN"]);

  const logs = await prisma.subscriptionLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { tenant: { select: { name: true, slug: true } } },
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">
          Subscription Logs
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Audit trail of all subscription changes
        </p>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
                <ScrollText className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                No Subscription Logs Yet
              </h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm text-center">
                Subscription changes will appear here as they happen.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>School</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id} className="hover:bg-muted/50">
                    <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </TableCell>
                    <TableCell className="font-medium">
                      {log.tenant.name}
                    </TableCell>
                    <TableCell>
                      <ActionBadge action={log.action} />
                    </TableCell>
                    <TableCell>
                      <TierBadge tier={log.tier} />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {log.amount ? formatCurrency(Number(log.amount)) : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs max-w-[200px] truncate">
                      {log.notes ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ActionBadge({ action }: { action: string }) {
  const map: Record<string, string> = {
    CREATED: "bg-blue-100 text-blue-800",
    UPGRADED: "bg-green-100 text-green-800",
    DOWNGRADED: "bg-amber-100 text-amber-800",
    RENEWED: "bg-green-100 text-green-800",
    SUSPENDED: "bg-red-100 text-red-800",
    REACTIVATED: "bg-green-100 text-green-800",
  };
  return (
    <Badge
      className={map[action] ?? "bg-zinc-100 text-zinc-700"}
      variant="secondary"
    >
      {action}
    </Badge>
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
    <Badge
      className={map[tier] ?? "bg-zinc-100 text-zinc-700"}
      variant="secondary"
    >
      {tier}
    </Badge>
  );
}
