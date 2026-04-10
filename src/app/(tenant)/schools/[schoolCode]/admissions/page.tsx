import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, Users, TrendingUp, CheckCircle, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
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
import { cn, formatDate } from "@/lib/utils";
import React from "react";

interface Props {
  params: { schoolCode: string };
}

function StatCard({
  label,
  value,
  icon,
  iconBg,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
          </div>
          <div
            className={cn(
              "h-12 w-12 rounded-xl flex items-center justify-center",
              iconBg
            )}
          >
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const STAGE_COLORS: Record<string, string> = {
  INQUIRY: "bg-blue-100 text-blue-800",
  DOCUMENT_COLLECTION: "bg-amber-100 text-amber-800",
  ENTRANCE_TEST: "bg-purple-100 text-purple-800",
  INTERVIEW: "bg-indigo-100 text-indigo-800",
  OFFER_MADE: "bg-cyan-100 text-cyan-800",
  ADMISSION_CONFIRMED: "bg-teal-100 text-teal-800",
  ENROLLED: "bg-green-100 text-green-800",
  DROPPED: "bg-red-100 text-red-800",
};

function formatStage(stage: string): string {
  return stage
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

export default async function AdmissionsPipelinePage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const inquiries = await prisma.admissionInquiry.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const totalInquiries = inquiries.length;
  const newThisWeek = inquiries.filter((i) => i.createdAt >= weekAgo).length;
  const converted = inquiries.filter((i) => i.stage === "ENROLLED").length;
  const pendingFollowup = inquiries.filter(
    (i) =>
      i.followUpDate &&
      i.followUpDate <= now &&
      !["ENROLLED", "DROPPED"].includes(i.stage)
  ).length;

  const schoolCode = params.schoolCode;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">
          Admissions Pipeline
        </h1>
        <Button asChild>
          <Link href={`/schools/${schoolCode}/admissions/new`}>
            <Plus className="w-4 h-4" />
            Add Inquiry
          </Link>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Inquiries"
          value={totalInquiries}
          icon={<Users className="w-6 h-6 text-blue-600" />}
          iconBg="bg-blue-100"
        />
        <StatCard
          label="New This Week"
          value={newThisWeek}
          icon={<TrendingUp className="w-6 h-6 text-emerald-600" />}
          iconBg="bg-emerald-100"
        />
        <StatCard
          label="Converted"
          value={converted}
          icon={<CheckCircle className="w-6 h-6 text-green-600" />}
          iconBg="bg-green-100"
        />
        <StatCard
          label="Pending Follow-up"
          value={pendingFollowup}
          icon={<Clock className="w-6 h-6 text-amber-600" />}
          iconBg="bg-amber-100"
        />
      </div>

      {/* Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student Name</TableHead>
              <TableHead>Parent Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Target Class</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {inquiries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                  No admission inquiries found
                </TableCell>
              </TableRow>
            ) : (
              inquiries.map((inquiry) => (
                <TableRow key={inquiry.id}>
                  <TableCell className="font-medium">
                    {inquiry.studentName}
                  </TableCell>
                  <TableCell>{inquiry.parentName}</TableCell>
                  <TableCell>{inquiry.parentPhone}</TableCell>
                  <TableCell>{inquiry.targetClass}</TableCell>
                  <TableCell>
                    <Badge
                      className={
                        STAGE_COLORS[inquiry.stage] ?? "bg-gray-100 text-gray-800"
                      }
                    >
                      {formatStage(inquiry.stage)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className="text-xs text-muted-foreground"
                    >
                      {formatStage(inquiry.source ?? "OTHER")}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDate(inquiry.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link
                        href={`/schools/${schoolCode}/admissions/${inquiry.id}`}
                      >
                        View
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
