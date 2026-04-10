import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatDate, getInitials } from "@/lib/utils";
import Link from "next/link";
import { Wallet, Bell, Calendar } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface Props {
  params: Promise<{ schoolCode: string }>;
}

export default async function ParentDashboard({ params }: Props) {
  const { schoolCode } = await params;
  const session = await requireRole(["PARENT"]);
  const userId = session.user.id!;

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { name: true } },
      guardianStudents: {
        where: { student: { isActive: true } },
        include: {
          student: {
            include: {
              class: true,
              section: true,
              attendances: {
                where: { date: { gte: thirtyDaysAgo } },
                orderBy: { date: "desc" },
              },
            },
          },
        },
        orderBy: { isPrimary: "desc" },
      },
    },
  });

  const parentName = guardianProfile?.user.name ?? "Parent";
  const children = guardianProfile?.guardianStudents.map((gs) => gs.student) ?? [];
  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Greeting ─────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">
          Hello, {parentName}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {formatDate(new Date())}
        </p>
      </div>

      {/* ── Children Grid ────────────────────────── */}
      {children.length === 0 ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-6 text-center">
            <p className="text-sm text-amber-700">
              No children linked to your account. Please contact the school administration.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {children.map((child) => {
            const totalDays = child.attendances.length;
            const presentDays = child.attendances.filter((a) => a.status === "PRESENT").length;
            const absentDays = child.attendances.filter((a) => a.status === "ABSENT").length;
            const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

            return (
              <Card key={child.id} className="overflow-hidden">
                <CardContent className="p-6">
                  {/* Child info */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                        {getInitials(child.name)}
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-foreground">{child.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {child.class?.name}
                          {child.section?.name ? ` • Section ${child.section.name}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Adm. No: {child.admissionNumber}
                        </p>
                      </div>
                    </div>
                    <Badge
                      className={
                        attendancePct >= 75
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
                      }
                    >
                      {attendancePct}% attendance
                    </Badge>
                  </div>

                  {/* Mini stats */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="bg-muted rounded-lg p-3 text-center">
                      <p className="text-xs text-muted-foreground">Present</p>
                      <p className="text-lg font-bold text-green-600">{presentDays}</p>
                    </div>
                    <div className="bg-muted rounded-lg p-3 text-center">
                      <p className="text-xs text-muted-foreground">Absent</p>
                      <p className="text-lg font-bold text-red-600">{absentDays}</p>
                    </div>
                    <div className="bg-muted rounded-lg p-3 text-center">
                      <p className="text-xs text-muted-foreground">Total Days</p>
                      <p className="text-lg font-bold text-foreground">{totalDays}</p>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/schools/${schoolCode}/parent/children/${child.id}/marks`}>
                        View Marks
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/schools/${schoolCode}/parent/children/${child.id}/attendance`}>
                        Attendance
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/schools/${schoolCode}/parent/leaves/new`}>
                        Apply Leave
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── Quick Actions ────────────────────────── */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href={`/schools/${schoolCode}/parent/fees`}
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:bg-muted transition-colors"
            >
              <div className="h-10 w-10 rounded-xl bg-green-100 flex items-center justify-center">
                <Wallet className="h-5 w-5 text-green-600" />
              </div>
              <span className="text-sm font-medium text-foreground">Pay Fees</span>
            </Link>
            <Link
              href={`/schools/${schoolCode}/parent/notifications`}
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:bg-muted transition-colors"
            >
              <div className="h-10 w-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <Bell className="h-5 w-5 text-blue-600" />
              </div>
              <span className="text-sm font-medium text-foreground">Notifications</span>
            </Link>
            <Link
              href={`/schools/${schoolCode}/parent/leaves/new`}
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:bg-muted transition-colors"
            >
              <div className="h-10 w-10 rounded-xl bg-amber-100 flex items-center justify-center">
                <Calendar className="h-5 w-5 text-amber-600" />
              </div>
              <span className="text-sm font-medium text-foreground">Apply for Leave</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
