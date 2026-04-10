import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatDate, formatCurrency } from "@/lib/utils";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Users,
  GraduationCap,
  GitBranch,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Search,
  IndianRupee,
  BookOpen,
  Briefcase,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import TenantActions from "./_components/TenantActions";
import TenantTabs from "./_components/TenantTabs";

export const metadata = { title: "School Detail — Super Admin" };

export default async function TenantDetailPage({
  params,
  searchParams,
}: {
  params: { tenantId: string };
  searchParams: { tab?: string; q?: string; page?: string };
}) {
  await requireRole(["SUPER_ADMIN"]);

  const tenant = await prisma.tenant.findUnique({
    where: { id: params.tenantId },
    select: {
      id: true,
      name: true,
      slug: true,
      schoolCode: true,
      phone: true,
      email: true,
      address: true,
      city: true,
      state: true,
      pincode: true,
      gstin: true,
      subscriptionTier: true,
      subscriptionStatus: true,
      subscriptionExpiresAt: true,
      maxStudents: true,
      onboardingCompleted: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      subscriptionLogs: {
        select: {
          id: true,
          action: true,
          tier: true,
          amount: true,
          performedBy: true,
          notes: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      _count: {
        select: { students: true, users: true, branches: true },
      },
    },
  });

  if (!tenant) notFound();

  // Parallel data fetches for all tabs
  const [
    staffCount,
    students,
    totalStudents,
    staffMembers,
    totalStaff,
    branches,
    feeStructures,
    feePayments,
    totalFeePayments,
  ] = await Promise.all([
    // Overview stat
    prisma.user.count({
      where: {
        tenantId: tenant.id,
        role: { in: ["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"] },
      },
    }),
    // Students tab
    prisma.student.findMany({
      where: {
        tenantId: tenant.id,
        ...(searchParams.q
          ? {
              OR: [
                { name: { contains: searchParams.q, mode: "insensitive" as const } },
                { admissionNumber: { contains: searchParams.q, mode: "insensitive" as const } },
                { uniqueId: { contains: searchParams.q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        uniqueId: true,
        admissionNumber: true,
        name: true,
        gender: true,
        dateOfBirth: true,
        boardType: true,
        status: true,
        isActive: true,
        admissionDate: true,
        class: { select: { name: true, numericGrade: true } },
        section: { select: { name: true } },
        branch: { select: { name: true, code: true } },
        guardianStudents: {
          select: {
            relationship: true,
            isPrimary: true,
            guardian: { select: { user: { select: { name: true, phone: true } } } },
          },
          where: { isPrimary: true },
          take: 1,
        },
      },
      orderBy: [{ class: { numericGrade: "asc" } }, { name: "asc" }],
      take: 50,
    }),
    prisma.student.count({ where: { tenantId: tenant.id } }),
    // Staff tab
    prisma.user.findMany({
      where: {
        tenantId: tenant.id,
        role: { in: ["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"] },
      },
      select: {
        id: true,
        uniqueId: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        branch: { select: { name: true, code: true } },
        staffProfile: {
          select: {
            employeeCode: true,
            designation: true,
            department: true,
            qualification: true,
            joiningDate: true,
            employmentType: true,
            baseSalary: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.user.count({
      where: {
        tenantId: tenant.id,
        role: { in: ["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"] },
      },
    }),
    // Branches tab
    prisma.branch.findMany({
      where: { tenantId: tenant.id },
      select: {
        id: true,
        name: true,
        code: true,
        address: true,
        city: true,
        phone: true,
        email: true,
        principalName: true,
        isMainBranch: true,
        isActive: true,
        _count: {
          select: { students: true, staff: true, classes: true },
        },
        classes: {
          select: {
            id: true,
            name: true,
            numericGrade: true,
            boardType: true,
            sections: { select: { name: true } },
            _count: { select: { students: true } },
          },
          orderBy: { numericGrade: "asc" },
        },
      },
      orderBy: [{ isMainBranch: "desc" }, { name: "asc" }],
    }),
    // Fee structures
    prisma.feeStructure.findMany({
      where: { tenantId: tenant.id },
      select: {
        id: true,
        name: true,
        feeType: true,
        amount: true,
        frequency: true,
        dueDate: true,
        isActive: true,
        academicYear: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
    // Fee payments
    prisma.feePayment.findMany({
      where: { tenantId: tenant.id },
      select: {
        id: true,
        receiptNumber: true,
        amount: true,
        totalAmount: true,
        paidAmount: true,
        status: true,
        dueDate: true,
        paymentDate: true,
        paymentMethod: true,
        student: { select: { name: true, admissionNumber: true } },
        feeStructure: { select: { name: true, feeType: true } },
      },
      orderBy: { dueDate: "desc" },
      take: 50,
    }),
    prisma.feePayment.count({ where: { tenantId: tenant.id } }),
  ]);

  // Fee summary calculations
  const feeSummary = {
    totalCollected: feePayments
      .filter((fp) => fp.status === "PAID")
      .reduce((sum, fp) => sum + Number(fp.paidAmount), 0),
    totalPending: feePayments
      .filter((fp) => fp.status === "PENDING")
      .reduce((sum, fp) => sum + Number(fp.totalAmount) - Number(fp.paidAmount), 0),
    totalOverdue: feePayments
      .filter((fp) => fp.status === "OVERDUE")
      .reduce((sum, fp) => sum + Number(fp.totalAmount) - Number(fp.paidAmount), 0),
    paidCount: feePayments.filter((fp) => fp.status === "PAID").length,
    pendingCount: feePayments.filter((fp) => fp.status === "PENDING").length,
    overdueCount: feePayments.filter((fp) => fp.status === "OVERDUE").length,
  };

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <Button variant="ghost" size="sm" asChild>
        <Link href="/admin/tenants">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Schools
        </Link>
      </Button>

      {/* Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-display font-bold text-foreground">
                {tenant.name}
              </h1>
              <div className="flex items-center gap-2 mt-1.5">
                <code className="text-xs font-mono text-muted-foreground">
                  {tenant.slug}
                </code>
                <span className="text-muted-foreground">·</span>
                <code className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">
                  {tenant.schoolCode}
                </code>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Created {formatDate(tenant.createdAt)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <TierBadge tier={tenant.subscriptionTier} />
              <StatusBadge status={tenant.subscriptionStatus} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Students"
          value={totalStudents}
          icon={<GraduationCap className="h-4 w-4" />}
          iconBg="bg-indigo-100 text-indigo-600"
        />
        <StatCard
          label="Staff"
          value={staffCount}
          icon={<Users className="h-4 w-4" />}
          iconBg="bg-emerald-100 text-emerald-600"
        />
        <StatCard
          label="Branches"
          value={tenant._count.branches}
          icon={<GitBranch className="h-4 w-4" />}
          iconBg="bg-amber-100 text-amber-600"
        />
        <StatCard
          label="Max Students"
          value={tenant.maxStudents}
          icon={<Building2 className="h-4 w-4" />}
          iconBg="bg-purple-100 text-purple-600"
        />
      </div>

      {/* Tabbed Content */}
      <TenantTabs tenantId={tenant.id}>
        {{
          overview: (
            <OverviewTab tenant={tenant} staffCount={staffCount} />
          ),
          students: (
            <StudentsTab
              students={students}
              totalStudents={totalStudents}
              query={searchParams.q}
              tenantId={tenant.id}
            />
          ),
          staff: (
            <StaffTab staffMembers={staffMembers} totalStaff={totalStaff} />
          ),
          branches: <BranchesTab branches={branches} />,
          financials: (
            <FinancialsTab
              feeStructures={feeStructures}
              feePayments={feePayments}
              totalFeePayments={totalFeePayments}
              feeSummary={feeSummary}
            />
          ),
        }}
      </TenantTabs>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════════
   OVERVIEW TAB
   ═══════════════════════════════════════════════════════════════════════════════ */

function OverviewTab({
  tenant,
  staffCount,
}: {
  tenant: any;
  staffCount: number;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-4">
      <div className="lg:col-span-2 space-y-6">
        {/* School Information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              School Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              <InfoRow
                icon={<Mail className="h-4 w-4" />}
                label="Email"
                value={tenant.email}
              />
              <InfoRow
                icon={<Phone className="h-4 w-4" />}
                label="Phone"
                value={tenant.phone}
              />
              <InfoRow
                icon={<MapPin className="h-4 w-4" />}
                label="City"
                value={tenant.city}
              />
              <InfoRow
                icon={<MapPin className="h-4 w-4" />}
                label="State"
                value={tenant.state}
              />
              <div className="sm:col-span-2">
                <InfoRow
                  icon={<MapPin className="h-4 w-4" />}
                  label="Address"
                  value={
                    [tenant.address, tenant.pincode]
                      .filter(Boolean)
                      .join(", ") || null
                  }
                />
              </div>
              {tenant.gstin && (
                <InfoRow
                  icon={<Briefcase className="h-4 w-4" />}
                  label="GSTIN"
                  value={tenant.gstin}
                />
              )}
              <InfoRow
                icon={<Calendar className="h-4 w-4" />}
                label="Last Updated"
                value={formatDate(tenant.updatedAt)}
              />
              {tenant.subscriptionExpiresAt && (
                <InfoRow
                  icon={<Calendar className="h-4 w-4" />}
                  label="Subscription Expires"
                  value={formatDate(tenant.subscriptionExpiresAt)}
                />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Subscription History */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Subscription History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {tenant.subscriptionLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No subscription activity recorded.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenant.subscriptionLogs.map((log: any) => (
                    <TableRow key={log.id} className="even:bg-muted/50">
                      <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                        {formatDate(log.createdAt)}
                      </TableCell>
                      <TableCell className="font-medium">
                        {log.action}
                      </TableCell>
                      <TableCell>
                        <TierBadge tier={log.tier} />
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(Number(log.amount))}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm max-w-[200px] truncate">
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

      {/* Right Column — Actions */}
      <div>
        <TenantActions
          tenantId={tenant.id}
          currentTier={tenant.subscriptionTier}
          currentStatus={tenant.subscriptionStatus}
          currentName={tenant.name}
        />
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════════
   STUDENTS TAB
   ═══════════════════════════════════════════════════════════════════════════════ */

function StudentsTab({
  students,
  totalStudents,
  query,
  tenantId,
}: {
  students: any[];
  totalStudents: number;
  query?: string;
  tenantId: string;
}) {
  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {totalStudents} student{totalStudents !== 1 ? "s" : ""} enrolled
        </p>
        {/* Search form */}
        <form method="GET" className="flex items-center gap-2">
          <input type="hidden" name="tab" value="students" />
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              name="q"
              defaultValue={query}
              placeholder="Search name, ID..."
              className="pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary w-64"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary">
            Search
          </Button>
        </form>
      </div>

      <Card>
        <CardContent className="p-0">
          {students.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">
              {query ? "No students match your search." : "No students enrolled yet."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Admission No.</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Gender</TableHead>
                  <TableHead>Guardian</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Admitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((s) => {
                  const guardian = s.guardianStudents[0];
                  return (
                    <TableRow key={s.id} className="even:bg-muted/50">
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>
                        <code className="text-xs font-mono">{s.admissionNumber}</code>
                      </TableCell>
                      <TableCell>
                        {s.class?.name ?? "—"}
                        {s.section ? `-${s.section.name}` : ""}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs">{s.branch?.name ?? "—"}</span>
                      </TableCell>
                      <TableCell className="text-sm capitalize">
                        {s.gender?.toLowerCase() ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {guardian ? (
                          <div>
                            <p className="font-medium text-xs">{guardian.guardian.user.name}</p>
                            <p className="text-xs text-muted-foreground">{guardian.guardian.user.phone}</p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={
                            s.isActive
                              ? "bg-green-100 text-green-800"
                              : "bg-zinc-100 text-zinc-500"
                          }
                        >
                          {s.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {formatDate(s.admissionDate)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════════
   STAFF TAB
   ═══════════════════════════════════════════════════════════════════════════════ */

function StaffTab({
  staffMembers,
  totalStaff,
}: {
  staffMembers: any[];
  totalStaff: number;
}) {
  return (
    <div className="space-y-4 mt-4">
      <p className="text-sm text-muted-foreground">
        {totalStaff} staff member{totalStaff !== 1 ? "s" : ""}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {staffMembers.map((m) => (
          <Card key={m.id}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-foreground">{m.name}</h3>
                  <p className="text-xs text-muted-foreground font-mono">
                    {m.uniqueId}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <RoleBadge role={m.role} />
                  {!m.isActive && (
                    <Badge variant="secondary" className="bg-red-100 text-red-700">
                      Inactive
                    </Badge>
                  )}
                </div>
              </div>

              {m.staffProfile && (
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{m.staffProfile.designation}</span>
                    {m.staffProfile.department && (
                      <span className="text-muted-foreground">
                        · {m.staffProfile.department}
                      </span>
                    )}
                  </div>
                  {m.staffProfile.qualification && (
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground text-xs">
                        {m.staffProfile.qualification}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <IndianRupee className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs">
                      {formatCurrency(Number(m.staffProfile.baseSalary))}/month
                    </span>
                    <span className="text-xs text-muted-foreground capitalize">
                      · {m.staffProfile.employmentType.toLowerCase().replace("_", " ")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      Joined {formatDate(m.staffProfile.joiningDate)}
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-3 pt-3 border-t border-border/50 flex items-center gap-4 text-xs text-muted-foreground">
                {m.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="h-3 w-3" /> {m.email}
                  </span>
                )}
                {m.phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {m.phone}
                  </span>
                )}
              </div>
              {m.branch && (
                <p className="text-xs text-muted-foreground mt-1">
                  Branch: {m.branch.name}
                </p>
              )}
              {m.lastLoginAt && (
                <p className="text-xs text-muted-foreground mt-1">
                  Last login: {formatDate(m.lastLoginAt)}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
        {staffMembers.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-12 col-span-full">
            No staff members found.
          </p>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════════
   BRANCHES TAB
   ═══════════════════════════════════════════════════════════════════════════════ */

function BranchesTab({ branches }: { branches: any[] }) {
  return (
    <div className="space-y-4 mt-4">
      <p className="text-sm text-muted-foreground">
        {branches.length} branch{branches.length !== 1 ? "es" : ""}
      </p>

      {branches.map((b) => (
        <Card key={b.id}>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CardTitle className="text-base">{b.name}</CardTitle>
                <code className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded">
                  {b.code}
                </code>
                {b.isMainBranch && (
                  <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                    Main
                  </Badge>
                )}
              </div>
              {!b.isActive && (
                <Badge variant="secondary" className="bg-red-100 text-red-700">
                  Inactive
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {/* Branch stats */}
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-lg font-bold">{b._count.students}</p>
                <p className="text-xs text-muted-foreground">Students</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-lg font-bold">{b._count.staff}</p>
                <p className="text-xs text-muted-foreground">Staff</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-lg font-bold">{b._count.classes}</p>
                <p className="text-xs text-muted-foreground">Classes</p>
              </div>
            </div>

            {/* Branch info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-4">
              {b.principalName && (
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Principal: {b.principalName}</span>
                </div>
              )}
              {b.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{b.phone}</span>
                </div>
              )}
              {b.address && (
                <div className="flex items-center gap-2 sm:col-span-2">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">
                    {[b.address, b.city].filter(Boolean).join(", ")}
                  </span>
                </div>
              )}
            </div>

            {/* Classes table */}
            {b.classes.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Classes
                </h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Class</TableHead>
                      <TableHead>Board</TableHead>
                      <TableHead>Sections</TableHead>
                      <TableHead className="text-right">Students</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {b.classes.map((c: any) => (
                      <TableRow key={c.id} className="even:bg-muted/50">
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {c.boardType}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {c.sections.map((s: any) => s.name).join(", ") || "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {c._count.students}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      {branches.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-12">
          No branches configured.
        </p>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════════
   FINANCIALS TAB
   ═══════════════════════════════════════════════════════════════════════════════ */

function FinancialsTab({
  feeStructures,
  feePayments,
  totalFeePayments,
  feeSummary,
}: {
  feeStructures: any[];
  feePayments: any[];
  totalFeePayments: number;
  feeSummary: {
    totalCollected: number;
    totalPending: number;
    totalOverdue: number;
    paidCount: number;
    pendingCount: number;
    overdueCount: number;
  };
}) {
  return (
    <div className="space-y-6 mt-4">
      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Collected</p>
            <p className="text-2xl font-bold text-green-600">
              {formatCurrency(feeSummary.totalCollected)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {feeSummary.paidCount} payment{feeSummary.paidCount !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Pending</p>
            <p className="text-2xl font-bold text-amber-600">
              {formatCurrency(feeSummary.totalPending)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {feeSummary.pendingCount} payment{feeSummary.pendingCount !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Overdue</p>
            <p className="text-2xl font-bold text-red-600">
              {formatCurrency(feeSummary.totalOverdue)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {feeSummary.overdueCount} payment{feeSummary.overdueCount !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Fee Structures */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Fee Structures
          </CardTitle>
        </CardHeader>
        <CardContent>
          {feeStructures.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No fee structures defined.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead>Academic Year</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feeStructures.map((fs) => (
                  <TableRow key={fs.id} className="even:bg-muted/50">
                    <TableCell className="font-medium">{fs.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">
                        {fs.feeType.toLowerCase().replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm capitalize">
                      {fs.frequency.toLowerCase()}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {fs.academicYear.name}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(Number(fs.amount))}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={
                          fs.isActive
                            ? "bg-green-100 text-green-800"
                            : "bg-zinc-100 text-zinc-500"
                        }
                      >
                        {fs.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Recent Payments ({totalFeePayments} total)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {feePayments.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No fee payments recorded.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Fee Type</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feePayments.map((fp) => (
                  <TableRow key={fp.id} className="even:bg-muted/50">
                    <TableCell>
                      <code className="text-xs font-mono">{fp.receiptNumber}</code>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{fp.student.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {fp.student.admissionNumber}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {fp.feeStructure.name}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(Number(fp.totalAmount))}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(Number(fp.paidAmount))}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(fp.dueDate)}
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={fp.status} />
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

/* ═══════════════════════════════════════════════════════════════════════════════
   SHARED COMPONENTS
   ═══════════════════════════════════════════════════════════════════════════════ */

function StatCard({
  label,
  value,
  icon,
  iconBg,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  iconBg: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-3 mb-2">
          <div className={`p-2 rounded-lg ${iconBg}`}>{icon}</div>
          <span className="text-sm font-medium text-muted-foreground">
            {label}
          </span>
        </div>
        <p className="text-2xl font-bold text-foreground">
          {value.toLocaleString("en-IN")}
        </p>
      </CardContent>
    </Card>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="text-muted-foreground mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground">{value ?? "—"}</p>
      </div>
    </div>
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
    <Badge className={map[tier] ?? "bg-zinc-100 text-zinc-700"} variant="secondary">
      {tier}
    </Badge>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-800",
    TRIAL: "bg-amber-100 text-amber-800",
    PAST_DUE: "bg-orange-100 text-orange-800",
    SUSPENDED: "bg-red-100 text-red-800",
    CANCELLED: "bg-zinc-100 text-zinc-500",
  };
  return (
    <Badge className={map[status] ?? "bg-zinc-100 text-zinc-500"} variant="secondary">
      {status.replace("_", " ")}
    </Badge>
  );
}

function RoleBadge({ role }: { role: string }) {
  const map: Record<string, string> = {
    TENANT_ADMIN: "bg-purple-100 text-purple-800",
    PROFESSOR: "bg-blue-100 text-blue-800",
    SUPPORT_STAFF: "bg-zinc-100 text-zinc-700",
  };
  const labels: Record<string, string> = {
    TENANT_ADMIN: "Admin",
    PROFESSOR: "Professor",
    SUPPORT_STAFF: "Support",
  };
  return (
    <Badge className={map[role] ?? "bg-zinc-100 text-zinc-700"} variant="secondary">
      {labels[role] ?? role}
    </Badge>
  );
}

function PaymentStatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PAID: "bg-green-100 text-green-800",
    PENDING: "bg-amber-100 text-amber-800",
    OVERDUE: "bg-red-100 text-red-700",
    PARTIAL: "bg-orange-100 text-orange-800",
    WAIVED: "bg-zinc-100 text-zinc-500",
    REFUNDED: "bg-blue-100 text-blue-800",
  };
  return (
    <Badge className={map[status] ?? "bg-zinc-100 text-zinc-500"} variant="secondary">
      {status}
    </Badge>
  );
}
