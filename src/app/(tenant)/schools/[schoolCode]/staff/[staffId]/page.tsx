import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
import { cn, formatDate, formatCurrency, getInitials } from "@/lib/utils";

interface Props {
  params: { schoolCode: string; staffId: string };
}

export default async function StaffDetailPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const staffProfile = await prisma.staffProfile.findFirst({
    where: { id: params.staffId, user: { tenantId } },
    include: {
      user: true,
      subjectAssignments: {
        include: { subject: { include: { class: true } } },
      },
      salarySlips: { take: 6, orderBy: { year: "desc" } },
    },
  });

  if (!staffProfile) notFound();

  const { user } = staffProfile;
  const schoolCode = params.schoolCode;

  function maskValue(val: string | null): string {
    if (!val) return "\u2014";
    if (val.length <= 4) return val;
    return "\u2022".repeat(val.length - 4) + val.slice(-4);
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link href={`/schools/${schoolCode}/staff`}>
          <ArrowLeft className="w-4 h-4" />
          Back to Staff
        </Link>
      </Button>

      {/* Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xl">
              {getInitials(user.name)}
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display text-foreground">
                {user.name}
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <Badge
                  className={
                    user.role === "PROFESSOR"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-purple-100 text-purple-800"
                  }
                >
                  {user.role === "PROFESSOR" ? "Professor" : "Support Staff"}
                </Badge>
                <span className="text-sm text-muted-foreground font-mono">
                  {staffProfile.employeeCode}
                </span>
                {staffProfile.department && (
                  <span className="text-sm text-muted-foreground">
                    {staffProfile.department}
                  </span>
                )}
                {staffProfile.designation && (
                  <span className="text-sm text-muted-foreground">
                    {staffProfile.designation}
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Personal Information */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Date of Birth</p>
              <p className="text-sm text-foreground">{user.dateOfBirth ? formatDate(user.dateOfBirth) : "\u2014"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Gender</p>
              <p className="text-sm text-foreground">{user.gender ?? "\u2014"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Phone</p>
              <p className="text-sm text-foreground">{user.phone ?? "\u2014"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Email</p>
              <p className="text-sm text-foreground">{user.email ?? "\u2014"}</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Address</p>
              <p className="text-sm text-foreground">{user.address ?? "\u2014"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Qualification</p>
              <p className="text-sm text-foreground">{staffProfile.qualification ?? "\u2014"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Joining Date</p>
              <p className="text-sm text-foreground">{formatDate(staffProfile.joiningDate)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Employment Type</p>
              <p className="text-sm text-foreground">
                {staffProfile.employmentType.replace(/_/g, " ")}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Salary Details */}
      <Card>
        <CardHeader>
          <CardTitle>Salary Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Base Salary</p>
              <p className="text-sm text-foreground font-semibold">
                {formatCurrency(Number(staffProfile.baseSalary))}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Bank Account</p>
              <p className="text-sm text-foreground font-mono">
                {maskValue(staffProfile.bankAccountNo)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">PAN Number</p>
              <p className="text-sm text-foreground font-mono">
                {maskValue(staffProfile.panNumber)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assigned Subjects (if PROFESSOR) */}
      {user.role === "PROFESSOR" && staffProfile.subjectAssignments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Assigned Subjects</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject Name</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Section</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffProfile.subjectAssignments.map((sa) => (
                  <TableRow key={sa.id}>
                    <TableCell>{sa.subject.name}</TableCell>
                    <TableCell>{sa.subject.class?.name ?? "\u2014"}</TableCell>
                    <TableCell>{"\u2014"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Recent Salary Slips */}
      {staffProfile.salarySlips.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Salary Slips</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month / Year</TableHead>
                  <TableHead>Gross</TableHead>
                  <TableHead>Net</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffProfile.salarySlips.map((slip) => (
                  <TableRow key={slip.id}>
                    <TableCell>
                      {slip.month} / {slip.year}
                    </TableCell>
                    <TableCell>{formatCurrency(Number(slip.grossSalary))}</TableCell>
                    <TableCell>{formatCurrency(Number(slip.netSalary))}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          slip.status === "PAID"
                            ? "bg-green-100 text-green-800"
                            : slip.status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }
                      >
                        {slip.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
