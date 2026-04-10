import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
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
import { CreateExamDialog } from "./_components/CreateExamDialog";

const EXAM_TYPE_COLORS: Record<string, string> = {
  UNIT_TEST: "bg-blue-100 text-blue-800 hover:bg-blue-100",
  HALF_YEARLY: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  ANNUAL: "bg-purple-100 text-purple-800 hover:bg-purple-100",
  INTERNAL_ASSESSMENT: "bg-indigo-100 text-indigo-800 hover:bg-indigo-100",
  PRACTICAL: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
  PROJECT: "bg-cyan-100 text-cyan-800 hover:bg-cyan-100",
};

const EXAM_TYPE_LABELS: Record<string, string> = {
  UNIT_TEST: "Unit Test",
  HALF_YEARLY: "Half Yearly",
  ANNUAL: "Annual",
  INTERNAL_ASSESSMENT: "Internal Assessment",
  PRACTICAL: "Practical",
  PROJECT: "Project",
};

export default async function ExamsPage() {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const exams = await prisma.exam.findMany({
    where: { tenantId },
    include: { academicYear: true },
    orderBy: { startDate: "desc" },
  });

  const academicYears = await prisma.academicYear.findMany({
    where: { tenantId },
    orderBy: { startDate: "desc" },
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">Exams</h1>
        <CreateExamDialog
          academicYears={academicYears.map((y) => ({ id: y.id, name: y.name }))}
        />
      </div>

      {exams.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <p className="text-lg font-medium">No exams created yet.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>All Exams</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exam Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Academic Year</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exams.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell className="font-medium">{exam.name}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          EXAM_TYPE_COLORS[exam.examType] ??
                          "bg-zinc-100 text-zinc-600 hover:bg-zinc-100"
                        }
                      >
                        {EXAM_TYPE_LABELS[exam.examType] ?? exam.examType}
                      </Badge>
                    </TableCell>
                    <TableCell>{exam.academicYear.name}</TableCell>
                    <TableCell>{formatDate(exam.startDate)}</TableCell>
                    <TableCell>{formatDate(exam.endDate)}</TableCell>
                    <TableCell>
                      {exam.isPublished ? (
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                          Published
                        </Badge>
                      ) : (
                        <Badge className="bg-zinc-100 text-zinc-600 hover:bg-zinc-100">
                          Draft
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button variant="ghost" size="sm">
                        <Pencil className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                      {!exam.isPublished && (
                        <Button variant="ghost" size="sm">
                          Publish
                        </Button>
                      )}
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
