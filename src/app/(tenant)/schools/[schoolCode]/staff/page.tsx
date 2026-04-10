import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, Users, Eye } from "lucide-react";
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
import { cn } from "@/lib/utils";
import StaffFilters from "./_components/StaffFilters";

interface Props {
  params: { schoolCode: string };
  searchParams: { [key: string]: string | undefined };
}

export default async function StaffListPage({ params, searchParams }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;
  const search = searchParams.search || "";
  const roleFilter = searchParams.role || "";
  const departmentFilter = searchParams.department || "";
  const designationFilter = searchParams.designation || "";
  const statusFilter = searchParams.status || "";
  const page = parseInt(searchParams.page || "1");
  const pageSize = 20;

  const where: any = {
    user: { tenantId, role: { in: ["PROFESSOR", "SUPPORT_STAFF"] } },
  };

  if (search) {
    where.OR = [
      { user: { name: { contains: search, mode: "insensitive" }, tenantId } },
      { employeeCode: { contains: search, mode: "insensitive" } },
      { user: { phone: { contains: search, mode: "insensitive" }, tenantId } },
    ];
  }
  if (roleFilter) where.user.role = roleFilter;
  if (departmentFilter) where.department = departmentFilter;
  if (designationFilter) where.designation = designationFilter;
  if (statusFilter && statusFilter !== "all") {
    where.user.isActive = statusFilter === "active";
  }

  const [staffMembers, total, allDepartments] = await Promise.all([
    prisma.staffProfile.findMany({
      where,
      include: { user: true },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { user: { name: "asc" } },
    }),
    prisma.staffProfile.count({ where }),
    prisma.staffProfile.findMany({
      where: { user: { tenantId } },
      select: { department: true },
      distinct: ["department"],
    }),
  ]);

  const departments = allDepartments
    .map((d) => d.department)
    .filter((d): d is string => d !== null)
    .sort();

  const totalPages = Math.ceil(total / pageSize);
  const schoolCode = params.schoolCode;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">
            Staff Directory
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage staff records
          </p>
        </div>
        <Button asChild>
          <Link href={`/schools/${schoolCode}/staff/new`}>
            <Plus className="w-4 h-4 mr-2" />
            Add Staff
          </Link>
        </Button>
      </div>

      <StaffFilters departments={departments} />

      {staffMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Users className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No staff members found
          </h3>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Get started by adding your first staff member
          </p>
          <Button asChild>
            <Link href={`/schools/${schoolCode}/staff/new`}>
              <Plus className="h-4 w-4 mr-2" />
              Add Staff
            </Link>
          </Button>
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Employee Code</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffMembers.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Link
                        href={`/schools/${schoolCode}/staff/${s.userId}`}
                        className="font-medium text-foreground hover:underline"
                      >
                        {s.user.name}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {s.employeeCode}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          s.user.role === "PROFESSOR"
                            ? "bg-blue-100 text-blue-800 hover:bg-blue-100"
                            : "bg-purple-100 text-purple-800 hover:bg-purple-100"
                        )}
                      >
                        {s.user.role === "PROFESSOR"
                          ? "Professor"
                          : "Support Staff"}
                      </Badge>
                    </TableCell>
                    <TableCell>{s.department ?? "—"}</TableCell>
                    <TableCell>{s.designation ?? "—"}</TableCell>
                    <TableCell>{s.user.phone ?? "—"}</TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          s.user.isActive
                            ? "bg-green-100 text-green-800 hover:bg-green-100"
                            : "bg-red-100 text-red-800 hover:bg-red-100"
                        )}
                      >
                        {s.user.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Link href={`/schools/${schoolCode}/staff/${s.userId}`}>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  Page {page} of {totalPages} ({total} staff)
                </p>
                <div className="flex gap-2">
                  {page > 1 ? (
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/schools/${schoolCode}/staff?page=${page - 1}${search ? `&search=${search}` : ""}${roleFilter ? `&role=${roleFilter}` : ""}${departmentFilter ? `&department=${departmentFilter}` : ""}${statusFilter ? `&status=${statusFilter}` : ""}`}
                      >
                        Previous
                      </Link>
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" disabled>
                      Previous
                    </Button>
                  )}
                  {page < totalPages ? (
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/schools/${schoolCode}/staff?page=${page + 1}${search ? `&search=${search}` : ""}${roleFilter ? `&role=${roleFilter}` : ""}${departmentFilter ? `&department=${departmentFilter}` : ""}${statusFilter ? `&status=${statusFilter}` : ""}`}
                      >
                        Next
                      </Link>
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" disabled>
                      Next
                    </Button>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
