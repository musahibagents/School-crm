import { requireSession } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import {
  Users,
  GraduationCap,
  CalendarCheck,
  AlertOctagon,
  CreditCard,
  CalendarClock,
  Sparkles,
  TrendingUp,
  ReceiptText,
  Clock,
  BarChart3,
  BookOpen,
  UserCheck,
  Calendar,
  Cake,
  UserX,
  ClipboardList,
  IndianRupee,
} from "lucide-react";
import { AttendanceChart, RevenueChart } from "@/components/dashboard/dashboard-charts";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";

interface Props {
  params: { schoolCode: string };
}

export default async function SchoolDashboard({ params }: Props) {
  const session = await requireSession();
  const { role, tenantId } = session.user;

  if (!tenantId) redirect("/login");

  // Check if tenant needs onboarding (only for admin)
  if (role === "TENANT_ADMIN") {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { onboardingCompleted: true },
    });
    if (tenant && !tenant.onboardingCompleted) {
      redirect(`/schools/${params.schoolCode}/onboarding`);
    }
  }

  // Route to role-specific dashboard
  switch (role) {
    case "TENANT_ADMIN":
      return <TenantAdminDashboard tenantId={tenantId} />;
    case "PROFESSOR":
      return <ProfessorDashboard tenantId={tenantId} userId={session.user.id!} />;
    case "SUPPORT_STAFF":
      return <StaffDashboard tenantId={tenantId} userId={session.user.id!} />;
    default:
      redirect(`/schools/${params.schoolCode}/parent/dashboard`);
  }
}

// ─── Tenant Admin Dashboard ───────────────────────────────────────────────────

async function TenantAdminDashboard({ tenantId }: { tenantId: string }) {
  const today = new Date();
  const todayDate = today.toISOString().split("T")[0];

  // Last 7 days for attendance chart
  const last7Days: Date[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    last7Days.push(d);
  }
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const currentMonth = today.getMonth();
  const firstOfMonth = new Date(today.getFullYear(), currentMonth, 1);
  const lastOfMonth = new Date(today.getFullYear(), currentMonth + 1, 0);

  const [
    totalStudents,
    totalStaff,
    presentStaffToday,
    pendingLeaves,
    overduePayments,
    absentToday,
    absentStudents,
    pendingAdmissions,
    birthdayStudents,
    birthdayStaff,
    feeCollectionThisMonth,
  ] = await Promise.all([
    prisma.student.count({ where: { tenantId, isActive: true } }),
    prisma.staffProfile.count({
      where: { user: { tenantId, isActive: true } },
    }),
    prisma.staffAttendance.count({
      where: {
        tenantId,
        date: new Date(todayDate),
        status: "PRESENT",
      },
    }),
    prisma.leaveApplication.count({
      where: { tenantId, status: "PENDING" },
    }),
    prisma.feePayment.count({
      where: {
        tenantId,
        status: "OVERDUE",
      },
    }),
    // Today's absent students count
    prisma.attendance.count({
      where: {
        tenantId,
        date: new Date(todayDate),
        status: "ABSENT",
      },
    }),
    // Today's absent student names (top 3)
    prisma.attendance.findMany({
      where: {
        tenantId,
        date: new Date(todayDate),
        status: "ABSENT",
      },
      include: { student: { select: { name: true } } },
      take: 3,
    }),
    // Pending admissions (not ENROLLED or DROPPED)
    prisma.admissionInquiry.count({
      where: {
        tenantId,
        stage: { notIn: ["ENROLLED", "DROPPED"] },
      },
    }),
    // Today's student birthdays
    prisma.$queryRawUnsafe<{ name: string }[]>(
      `SELECT name FROM "Student" WHERE "tenantId" = $1 AND "isActive" = true AND EXTRACT(MONTH FROM "dateOfBirth") = $2 AND EXTRACT(DAY FROM "dateOfBirth") = $3 LIMIT 5`,
      tenantId,
      today.getMonth() + 1,
      today.getDate()
    ),
    // Today's staff birthdays
    prisma.$queryRawUnsafe<{ name: string }[]>(
      `SELECT name FROM "User" WHERE "tenantId" = $1 AND "isActive" = true AND "dateOfBirth" IS NOT NULL AND EXTRACT(MONTH FROM "dateOfBirth") = $2 AND EXTRACT(DAY FROM "dateOfBirth") = $3 LIMIT 5`,
      tenantId,
      today.getMonth() + 1,
      today.getDate()
    ),
    // Fee collection this month
    prisma.feePayment.aggregate({
      where: {
        tenantId,
        status: "PAID",
        paymentDate: { gte: firstOfMonth, lte: lastOfMonth },
      },
      _sum: { amount: true },
    }),
  ]);

  // Fetch real attendance data for last 7 days
  const attendanceChartData = await Promise.all(
    last7Days.map(async (date) => {
      const dateStr = date.toISOString().split("T")[0]!;
      const present = await prisma.staffAttendance.count({
        where: { tenantId, date: new Date(dateStr), status: "PRESENT" },
      });
      return { day: dayNames[date.getDay()]!, present };
    })
  );

  // Fetch real fee collection data for last 6 months
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const revenueChartData: { month: string; collected: number; pending: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const [paidPayments, pendingPayments] = await Promise.all([
      prisma.feePayment.aggregate({
        where: { tenantId, status: "PAID", paymentDate: { gte: d, lte: monthEnd } },
        _sum: { amount: true },
      }),
      prisma.feePayment.aggregate({
        where: { tenantId, status: { in: ["PENDING", "OVERDUE"] }, dueDate: { gte: d, lte: monthEnd } },
        _sum: { amount: true },
      }),
    ]);
    revenueChartData.push({
      month: monthNames[d.getMonth()]!,
      collected: Number(paidPayments._sum?.amount ?? 0),
      pending: Number(pendingPayments._sum?.amount ?? 0),
    });
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">
            Platform Overview
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {format(today, "EEEE, d MMMM yyyy")}
          </p>
        </div>
      </div>

      {/* Key Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Total Students"
          value={totalStudents}
          icon={<GraduationCap className="h-5 w-5" />}
          iconBg="bg-blue-100 text-blue-600"
        />
        <StatCard
          label="Faculty Present Today"
          value={`${presentStaffToday} / ${totalStaff}`}
          icon={<Users className="h-5 w-5" />}
          iconBg="bg-emerald-100 text-emerald-600"
        />
        <StatCard
          label="Pending Leaves"
          value={pendingLeaves}
          icon={<CalendarClock className="h-5 w-5" />}
          iconBg="bg-amber-100 text-amber-600"
        />
        <StatCard
          label="Overdue Fees"
          value={overduePayments}
          icon={<AlertOctagon className="h-5 w-5" />}
          iconBg="bg-red-100 text-red-600"
        />
      </div>

      {/* Additional Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Teachers Present Today"
          value={`${presentStaffToday} / ${totalStaff}`}
          icon={<UserCheck className="h-5 w-5" />}
          iconBg="bg-teal-100 text-teal-600"
        />
        <StatCard
          label="Fee Collection This Month"
          value={`₹${Number(feeCollectionThisMonth._sum?.amount ?? 0).toLocaleString("en-IN")}`}
          icon={<IndianRupee className="h-5 w-5" />}
          iconBg="bg-green-100 text-green-600"
        />
      </div>

      {/* Dashboard Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Today's Absentees */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="h-9 w-9 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
                <UserX className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Today&apos;s Absentees</h3>
            </div>
            <p className="text-2xl font-bold text-foreground">{absentToday}</p>
            <p className="text-xs text-muted-foreground mt-1">students absent today</p>
            {absentStudents.length > 0 && (
              <div className="mt-3 space-y-1">
                {absentStudents.map((a) => (
                  <p key={a.id} className="text-xs text-muted-foreground truncate">
                    {a.student.name}
                  </p>
                ))}
                {absentToday > 3 && (
                  <p className="text-xs text-primary font-medium">+{absentToday - 3} more</p>
                )}
              </div>
            )}
            <Link href="attendance" className="inline-block mt-3 text-xs font-medium text-primary hover:underline">
              View attendance →
            </Link>
          </CardContent>
        </Card>

        {/* Pending Approvals */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="h-9 w-9 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
                <ClipboardList className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Pending Approvals</h3>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Pending Leaves</span>
                <span className="text-sm font-bold text-foreground">{pendingLeaves}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Pending Admissions</span>
                <span className="text-sm font-bold text-foreground">{pendingAdmissions}</span>
              </div>
            </div>
            <div className="mt-3 flex gap-3">
              <Link href="leaves" className="text-xs font-medium text-primary hover:underline">
                Leaves →
              </Link>
              <Link href="admissions" className="text-xs font-medium text-primary hover:underline">
                Admissions →
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Today's Birthdays */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="h-9 w-9 rounded-lg bg-pink-100 text-pink-600 flex items-center justify-center">
                <Cake className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Today&apos;s Birthdays</h3>
            </div>
            {birthdayStudents.length === 0 && birthdayStaff.length === 0 ? (
              <p className="text-sm text-muted-foreground">No birthdays today</p>
            ) : (
              <div className="space-y-2">
                {birthdayStudents.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Students</p>
                    {birthdayStudents.map((s, i) => (
                      <p key={i} className="text-sm text-foreground truncate">{s.name}</p>
                    ))}
                  </div>
                )}
                {birthdayStaff.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Staff</p>
                    {birthdayStaff.map((s, i) => (
                      <p key={i} className="text-sm text-foreground truncate">{s.name}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-lg border border-border shadow-sm p-6">
          <div className="flex flex-row justify-between items-start">
            <div>
              <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                Attendance Trends
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Weekly student appearance metrics
              </p>
            </div>
            <span className="text-xs font-medium text-muted-foreground bg-muted px-2.5 py-1 rounded-md">
              Last 7 days
            </span>
          </div>
          <AttendanceChart data={attendanceChartData} />
        </div>

        <div className="lg:col-span-1 bg-white rounded-lg border border-border shadow-sm p-6">
          <div>
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Revenue Stream
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Monthly fee collection vs delays
            </p>
          </div>
          <RevenueChart data={revenueChartData} />
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-base font-semibold text-foreground mb-4">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <QuickAction href="attendance" label="Mark Attendance" icon={<CalendarCheck className="h-5 w-5" />} color="blue" />
          <QuickAction href="admissions" label="Admissions Pipeline" icon={<Users className="h-5 w-5" />} color="indigo" />
          <QuickAction href="finance/fees" label="Fee Collection" icon={<CreditCard className="h-5 w-5" />} color="emerald" />
          <QuickAction href="ai/timetable" label="AI Timetable" icon={<Sparkles className="h-5 w-5" />} color="purple" />
        </div>
      </div>
    </div>
  );
}

// ─── Professor Dashboard ──────────────────────────────────────────────────────

async function ProfessorDashboard({ tenantId, userId }: { tenantId: string; userId: string }) {
  const today = new Date();
  const yearStart = new Date(today.getFullYear(), 0, 1);

  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    include: {
      mentorClass: { include: { sections: { include: { students: true } } } },
    },
  });

  const [allSlots, approvedLeaves] = await Promise.all([
    prisma.timetableSlot.findMany({
      where: { staffProfileId: staffProfile?.id },
      include: { subject: true, class: true, section: true },
    }),
    prisma.leaveApplication.count({
      where: {
        tenantId,
        applicantId: userId,
        status: "APPROVED",
        fromDate: { gte: yearStart },
      },
    }),
  ]);

  const leaveBalance = Math.max(0, 12 - approvedLeaves);

  const todaySlots = allSlots
    .filter((slot) => slot.dayOfWeek === getDayOfWeek(today))
    .sort((a, b) => a.periodNumber - b.periodNumber);

  const uniqueClassCount = new Set(allSlots.map((s) => s.classId)).size;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">
          My Dashboard
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {format(today, "EEEE, d MMMM yyyy")}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="My Classes"
          value={uniqueClassCount}
          icon={<BookOpen className="h-5 w-5" />}
          iconBg="bg-blue-100 text-blue-600"
        />
        <StatCard
          label="Today's Periods"
          value={todaySlots.length}
          icon={<Clock className="h-5 w-5" />}
          iconBg="bg-emerald-100 text-emerald-600"
        />
        <StatCard
          label="Mentor Class"
          value={staffProfile?.mentorClass?.name ?? "None"}
          icon={<Users className="h-5 w-5" />}
          iconBg="bg-amber-100 text-amber-600"
        />
        <StatCard
          label="Leave Balance"
          value={`${leaveBalance} days`}
          icon={<CalendarClock className="h-5 w-5" />}
          iconBg="bg-purple-100 text-purple-600"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Schedule */}
        <div className="bg-white rounded-lg border border-border shadow-sm p-6">
          <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            Today&apos;s Schedule
          </h2>
          {todaySlots.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 border border-dashed border-border rounded-lg">
              <CalendarCheck className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">No classes scheduled for today.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {todaySlots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center gap-4 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex flex-col items-center justify-center bg-primary/10 text-primary rounded-md px-2.5 py-1.5 shrink-0">
                    <span className="text-xs font-semibold">{slot.startTime}</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-foreground">
                      {slot.subject.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {slot.class.name}{slot.section ? ` - ${slot.section.name}` : ""}
                    </p>
                    {slot.isAdditionalClass && (
                      <span className="inline-block mt-1 text-[10px] font-medium bg-orange-50 text-orange-600 px-1.5 py-0.5 rounded">
                        ADDITIONAL
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div>
          <h2 className="text-base font-semibold text-foreground mb-4">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <QuickAction href="attendance" label="Attendance" icon={<CalendarCheck className="h-5 w-5" />} color="blue" />
            <QuickAction href="marks" label="Evaluate" icon={<ReceiptText className="h-5 w-5" />} color="indigo" />
            <QuickAction href="leaves" label="Leaves" icon={<CalendarClock className="h-5 w-5" />} color="emerald" />
            <QuickAction href="ai/question-paper" label="Gen AI QP" icon={<Sparkles className="h-5 w-5" />} color="purple" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Support Staff Dashboard ──────────────────────────────────────────────────

async function StaffDashboard({ tenantId, userId }: { tenantId: string; userId: string }) {
  const today = new Date();
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const yearStart = new Date(today.getFullYear(), 0, 1);

  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
  });

  const [daysPresent, nextHoliday, approvedLeaves] = await Promise.all([
    prisma.staffAttendance.count({
      where: {
        tenantId,
        staffProfileId: staffProfile?.id,
        date: { gte: firstOfMonth },
        status: "PRESENT",
      },
    }),
    prisma.holiday.findFirst({
      where: { tenantId, date: { gte: today } },
      orderBy: { date: "asc" },
      select: { name: true, date: true },
    }),
    prisma.leaveApplication.count({
      where: {
        tenantId,
        applicantId: userId,
        status: "APPROVED",
        fromDate: { gte: yearStart },
      },
    }),
  ]);

  const staffLeaveBalance = Math.max(0, 12 - approvedLeaves);

  const nextHolidayLabel = nextHoliday
    ? `${nextHoliday.name} (${format(nextHoliday.date, "d MMM")})`
    : "None upcoming";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Staff Portal</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {format(today, "EEEE, d MMMM yyyy")}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Days Present This Month"
          value={daysPresent}
          icon={<UserCheck className="h-5 w-5" />}
          iconBg="bg-blue-100 text-blue-600"
        />
        <StatCard
          label="Leave Balance"
          value={`${staffLeaveBalance} days`}
          icon={<CalendarClock className="h-5 w-5" />}
          iconBg="bg-emerald-100 text-emerald-600"
        />
        <StatCard
          label="Next Holiday"
          value={nextHolidayLabel}
          icon={<Calendar className="h-5 w-5" />}
          iconBg="bg-amber-100 text-amber-600"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <QuickAction href="attendance" label="My Attendance" icon={<CalendarCheck className="h-5 w-5" />} color="blue" />
        <QuickAction href="leaves" label="Leave Forms" icon={<CalendarClock className="h-5 w-5" />} color="indigo" />
      </div>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
          <div className={cn("h-12 w-12 rounded-xl flex items-center justify-center", iconBg)}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function QuickAction({
  href,
  label,
  icon,
  color,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  color: "blue" | "emerald" | "indigo" | "purple";
}) {
  const colorMap = {
    blue: "text-blue-600 bg-blue-50 group-hover:bg-blue-100",
    emerald: "text-emerald-600 bg-emerald-50 group-hover:bg-emerald-100",
    indigo: "text-indigo-600 bg-indigo-50 group-hover:bg-indigo-100",
    purple: "text-purple-600 bg-purple-50 group-hover:bg-purple-100",
  };

  return (
    <Link
      href={href}
      className="group flex flex-col items-center justify-center gap-3 p-6 bg-white rounded-lg border border-border shadow-sm hover:border-primary/30 hover:shadow-md transition-all text-center"
    >
      <div className={cn("p-2.5 rounded-lg transition-colors", colorMap[color])}>
        {icon}
      </div>
      <span className="text-sm font-medium text-foreground">{label}</span>
    </Link>
  );
}

type DayOfWeek = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY";

function getDayOfWeek(date: Date): DayOfWeek {
  const days: DayOfWeek[] = [
    "SUNDAY" as DayOfWeek,
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];
  return days[date.getDay()] ?? "MONDAY";
}
