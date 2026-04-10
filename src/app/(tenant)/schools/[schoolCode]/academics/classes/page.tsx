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
import { Plus, Pencil } from "lucide-react";
import { AddClassDialog } from "./_components/AddClassDialog";

const BOARD_COLORS: Record<string, string> = {
  CBSE: "bg-blue-100 text-blue-800 hover:bg-blue-100",
  ICSE: "bg-purple-100 text-purple-800 hover:bg-purple-100",
  STATE: "bg-green-100 text-green-800 hover:bg-green-100",
  IB: "bg-orange-100 text-orange-800 hover:bg-orange-100",
  IGCSE: "bg-pink-100 text-pink-800 hover:bg-pink-100",
};

export default async function ClassesPage() {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const classes = await prisma.class.findMany({
    where: { tenantId },
    include: { sections: true, _count: { select: { students: true } } },
    orderBy: { numericGrade: "asc" },
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">Classes</h1>
        <AddClassDialog />
      </div>

      {classes.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <p className="text-lg font-medium">No classes configured.</p>
            <p className="text-sm mt-1">Add your first class to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>All Classes</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Class Name</TableHead>
                  <TableHead>Numeric Grade</TableHead>
                  <TableHead>Board Type</TableHead>
                  <TableHead>Sections</TableHead>
                  <TableHead>Student Count</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.map((cls) => (
                  <TableRow key={cls.id}>
                    <TableCell className="font-medium">{cls.name}</TableCell>
                    <TableCell>{cls.numericGrade}</TableCell>
                    <TableCell>
                      <Badge className={BOARD_COLORS[cls.boardType] ?? "bg-zinc-100 text-zinc-600 hover:bg-zinc-100"}>
                        {cls.boardType}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {cls.sections.length > 0
                        ? cls.sections.map((s) => s.name).join(", ")
                        : <span className="text-muted-foreground">None</span>}
                    </TableCell>
                    <TableCell>{cls._count.students}</TableCell>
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
