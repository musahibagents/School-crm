import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Clock, LogIn, LogOut } from "lucide-react";
import SelfAttendanceActions from "./_components/SelfAttendanceActions";

export default async function SelfAttendancePage() {
  const session = await requireRole(["SUPPORT_STAFF"]);
  const tenantId = session.user.tenantId!;
  const userId = session.user.id!;

  if (!tenantId) redirect("/login");

  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
  });

  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  let todayAttendance = null;
  let monthAttendance: any[] = [];

  if (staffProfile) {
    const todayStr = now.toISOString().split("T")[0];
    todayAttendance = await prisma.staffAttendance.findUnique({
      where: {
        staffProfileId_date: {
          staffProfileId: staffProfile.id,
          date: new Date(todayStr),
        },
      },
    });
    monthAttendance = await prisma.staffAttendance.findMany({
      where: {
        tenantId,
        staffProfileId: staffProfile.id,
        date: { gte: firstOfMonth },
      },
      orderBy: { date: "asc" },
    });
  }

  const todayStr = format(now, "EEEE, d MMMM yyyy");

  // Build month days for the grid
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthDays = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(now.getFullYear(), now.getMonth(), d);
    const dayOfWeek = date.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const record = monthAttendance.find(
      (r) => new Date(r.date).getDate() === d
    );
    monthDays.push({ date, day: d, isWeekend, record });
  }

  const presentDays = monthAttendance.filter((r) => r.status === "PRESENT").length;
  const absentDays = monthAttendance.filter((r) => r.status === "ABSENT").length;
  const lateDays = monthAttendance.filter((r) => r.status === "LATE").length;

  const statusBadge = (status: string) => {
    switch (status) {
      case "PRESENT":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Present</Badge>;
      case "ABSENT":
        return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Absent</Badge>;
      case "LATE":
        return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Late</Badge>;
      case "ON_LEAVE":
        return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">On Leave</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">
          My Attendance
        </h1>
        <p className="text-muted-foreground mt-1">{todayStr}</p>
      </div>

      {/* Today's Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Today
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <div className="flex-1 space-y-2">
              {todayAttendance ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-4">
                    {statusBadge(todayAttendance.status)}
                  </div>
                  <div className="flex items-center gap-6 text-sm text-muted-foreground">
                    {todayAttendance.checkInTime && (
                      <span className="flex items-center gap-1">
                        <LogIn className="h-4 w-4" />
                        Check-in: {format(new Date(todayAttendance.checkInTime), "hh:mm aa")}
                      </span>
                    )}
                    {todayAttendance.checkOutTime && (
                      <span className="flex items-center gap-1">
                        <LogOut className="h-4 w-4" />
                        Check-out: {format(new Date(todayAttendance.checkOutTime), "hh:mm aa")}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">
                  You have not checked in yet today.
                </p>
              )}
            </div>
            <SelfAttendanceActions
              hasCheckedIn={!!todayAttendance?.checkInTime}
              hasCheckedOut={!!todayAttendance?.checkOutTime}
            />
          </div>
        </CardContent>
      </Card>

      {/* Monthly Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-blue-600">{monthAttendance.length}</p>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">Days Marked</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-green-600">{presentDays}</p>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">Present</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-red-600">{absentDays}</p>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">Absent</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-amber-600">{lateDays}</p>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">Late</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* This Month Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            {format(now, "MMMM yyyy")} — Daily Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Check-in</TableHead>
                <TableHead>Check-out</TableHead>
                <TableHead>Hours Worked</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {monthDays
                .filter((d) => d.date <= now)
                .map((d) => {
                  const hoursWorked =
                    d.record?.checkInTime && d.record?.checkOutTime
                      ? (
                          (new Date(d.record.checkOutTime).getTime() -
                            new Date(d.record.checkInTime).getTime()) /
                          (1000 * 60 * 60)
                        ).toFixed(1)
                      : "—";

                  return (
                    <TableRow
                      key={d.day}
                      className={d.isWeekend ? "bg-muted/50 text-muted-foreground" : ""}
                    >
                      <TableCell>
                        {format(d.date, "dd MMM (EEE)")}
                        {d.isWeekend && (
                          <span className="ml-2 text-xs text-muted-foreground">Weekend</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {d.isWeekend ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : d.record ? (
                          statusBadge(d.record.status)
                        ) : (
                          <span className="text-xs text-muted-foreground">Not marked</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {d.record?.checkInTime
                          ? format(new Date(d.record.checkInTime), "hh:mm aa")
                          : "—"}
                      </TableCell>
                      <TableCell>
                        {d.record?.checkOutTime
                          ? format(new Date(d.record.checkOutTime), "hh:mm aa")
                          : "—"}
                      </TableCell>
                      <TableCell>{hoursWorked}{hoursWorked !== "—" ? "h" : ""}</TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
