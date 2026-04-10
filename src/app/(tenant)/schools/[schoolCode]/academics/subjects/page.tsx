import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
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
import { Pencil } from "lucide-react";
import { AddSubjectDialog } from "./_components/AddSubjectDialog";
import { ClassFilter } from "./_components/ClassFilter";

export default async function SubjectsPage({
  searchParams,
}: {
  searchParams: { class?: string };
}) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const classFilter = searchParams.class || "";

  const classes = await prisma.class.findMany({
    where: { tenantId },
    orderBy: { numericGrade: "asc" },
  });

  const subjects = await prisma.subject.findMany({
    where: { tenantId, ...(classFilter ? { classId: classFilter } : {}) },
    include: {
      class: true,
      subjectAssignments: {
        include: { staffProfile: { include: { user: true } } },
      },
    },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">Subjects</h1>
        <AddSubjectDialog classes={classes.map((c) => ({ id: c.id, name: c.name }))} />
      </div>

      <ClassFilter
        classes={classes.map((c) => ({ id: c.id, name: c.name }))}
        currentFilter={classFilter}
      />

      {subjects.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <p className="text-lg font-medium">No subjects found.</p>
            <p className="text-sm mt-1">Add a subject to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>All Subjects</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Max Marks</TableHead>
                  <TableHead>Passing Marks</TableHead>
                  <TableHead>Assigned Teacher</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjects.map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell className="font-medium">{sub.name}</TableCell>
                    <TableCell className="font-mono text-muted-foreground">{sub.code}</TableCell>
                    <TableCell>{sub.class.name}</TableCell>
                    <TableCell>{sub.maxMarks}</TableCell>
                    <TableCell>{sub.passingMarks}</TableCell>
                    <TableCell>
                      {sub.subjectAssignments[0]?.staffProfile.user.name ?? (
                        <span className="text-muted-foreground italic">Unassigned</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">
                        <Pencil className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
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
