import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, Eye, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import StudentFilters from "./_components/StudentFilters";

interface Props {
  params: { schoolCode: string };
  searchParams: { [key: string]: string | undefined };
}

export default async function StudentsListPage({ params, searchParams }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;
  const search = searchParams.search || "";
  const classFilter = searchParams.class || "";
  const sectionFilter = searchParams.section || "";
  const genderFilter = searchParams.gender || "";
  const statusFilter = searchParams.status || "";
  const page = parseInt(searchParams.page || "1");
  const pageSize = 20;

  const where: any = { tenantId };
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { admissionNumber: { contains: search, mode: "insensitive" } },
      { rollNumber: { contains: search, mode: "insensitive" } },
      { uniqueId: { contains: search, mode: "insensitive" } },
    ];
  }
  if (classFilter) where.classId = classFilter;
  if (sectionFilter) where.sectionId = sectionFilter;
  if (genderFilter) where.gender = genderFilter;
  if (statusFilter && statusFilter !== "all") {
    where.isActive = statusFilter === "active";
  }

  const [students, total, classes] = await Promise.all([
    prisma.student.findMany({
      where,
      include: { class: true, section: true },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { name: "asc" },
    }),
    prisma.student.count({ where }),
    prisma.class.findMany({
      where: { tenantId },
      include: { sections: { orderBy: { name: "asc" } } },
      orderBy: { numericGrade: "asc" },
    }),
  ]);

  const totalPages = Math.ceil(total / pageSize);
  const schoolCode = params.schoolCode;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Students</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage student records</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" asChild>
            <Link href={`/schools/${schoolCode}/students/import`}>Import CSV</Link>
          </Button>
          <Button asChild>
            <Link href={`/schools/${schoolCode}/students/new`}>
              <Plus className="h-4 w-4 mr-2" />
              Add Student
            </Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <StudentFilters
        classes={classes.map((c) => ({
          id: c.id,
          name: c.name,
          sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
        }))}
      />

      {/* Table */}
      {students.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Users className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold text-foreground">No students found</h3>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Get started by adding your first student
          </p>
          <Button asChild>
            <Link href={`/schools/${schoolCode}/students/new`}>
              <Plus className="h-4 w-4 mr-2" />
              Add Student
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
                  <TableHead>Admission No</TableHead>
                  <TableHead>Unique ID</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Section</TableHead>
                  <TableHead>Roll No</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <Link
                        href={`/schools/${schoolCode}/students/${student.id}`}
                        className="font-medium text-foreground hover:underline"
                      >
                        {student.name}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {student.admissionNumber}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {student.uniqueId}
                    </TableCell>
                    <TableCell>{student.class?.name ?? "\u2014"}</TableCell>
                    <TableCell>{student.section?.name ?? "\u2014"}</TableCell>
                    <TableCell>{student.rollNumber ?? "\u2014"}</TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          student.isActive
                            ? "bg-green-100 text-green-800 hover:bg-green-100"
                            : "bg-red-100 text-red-800 hover:bg-red-100"
                        )}
                      >
                        {student.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Link href={`/schools/${schoolCode}/students/${student.id}`}>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  Page {page} of {totalPages} ({total} students)
                </p>
                <div className="flex gap-2">
                  {page > 1 ? (
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/schools/${schoolCode}/students?page=${page - 1}${search ? `&search=${search}` : ""}${classFilter ? `&class=${classFilter}` : ""}${statusFilter ? `&status=${statusFilter}` : ""}`}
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
                        href={`/schools/${schoolCode}/students?page=${page + 1}${search ? `&search=${search}` : ""}${classFilter ? `&class=${classFilter}` : ""}${statusFilter ? `&status=${statusFilter}` : ""}`}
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
