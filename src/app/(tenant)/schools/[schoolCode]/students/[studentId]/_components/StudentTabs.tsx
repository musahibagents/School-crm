"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { cn, formatDate, formatCurrency, calculateGrade, getGradeColor } from "@/lib/utils";

interface Guardian {
  id: string;
  relationship: string;
  isPrimary: boolean;
  name: string;
  phone: string | null;
  email: string | null;
}

interface AttendanceRecord {
  id: string;
  date: string;
  status: string;
}

interface MarkRecord {
  id: string;
  examName: string;
  subjectName: string;
  marksObtained: number;
  maxMarks: number;
  grade: string | null;
}

interface FeeRecord {
  id: string;
  feeType: string;
  amount: number;
  status: string;
  dueDate: string;
}

interface Props {
  data: {
    student: {
      dateOfBirth: string | null;
      gender: string | null;
      bloodGroup: string | null;
      address: string | null;
      city: string | null;
      pincode: string | null;
    };
    guardians: Guardian[];
    attendance: {
      presentCount: number;
      absentCount: number;
      percentage: number;
      records: AttendanceRecord[];
    };
    marks: MarkRecord[];
    fees: FeeRecord[];
  };
}

function InfoField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium text-foreground">{value || "\u2014"}</p>
    </div>
  );
}

export default function StudentTabs({ data }: Props) {
  const { student, guardians, attendance, marks, fees } = data;

  return (
    <Tabs defaultValue="overview">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="attendance">Attendance</TabsTrigger>
        <TabsTrigger value="marks">Marks</TabsTrigger>
        <TabsTrigger value="fees">Fees</TabsTrigger>
      </TabsList>

      {/* Overview */}
      <TabsContent value="overview" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Personal Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <InfoField
                label="Date of Birth"
                value={student.dateOfBirth ? formatDate(student.dateOfBirth) : null}
              />
              <InfoField label="Gender" value={student.gender} />
              <InfoField
                label="Blood Group"
                value={
                  student.bloodGroup
                    ?.replace("_", " ")
                    .replace("POS", "+")
                    .replace("NEG", "-") ?? null
                }
              />
              <InfoField label="Address" value={student.address} />
              <InfoField label="City" value={student.city} />
              <InfoField label="Pincode" value={student.pincode} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Guardians</CardTitle>
          </CardHeader>
          <CardContent>
            {guardians.length === 0 ? (
              <p className="text-sm text-muted-foreground">No guardians linked</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {guardians.map((g) => (
                  <div
                    key={g.id}
                    className={cn(
                      "border rounded-lg p-4",
                      g.isPrimary && "border-primary/30 bg-primary/5"
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm">{g.name}</span>
                      {g.isPrimary && (
                        <Badge variant="info" className="text-xs">Primary</Badge>
                      )}
                      <Badge variant="secondary" className="text-xs">{g.relationship}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{g.phone ?? "\u2014"}</p>
                    <p className="text-sm text-muted-foreground">{g.email ?? "\u2014"}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Attendance */}
      <TabsContent value="attendance" className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-3xl font-bold text-green-600">{attendance.presentCount}</p>
              <p className="text-sm text-muted-foreground mt-1">Present</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-3xl font-bold text-red-600">{attendance.absentCount}</p>
              <p className="text-sm text-muted-foreground mt-1">Absent</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-3xl font-bold text-foreground">{attendance.percentage}%</p>
              <p className="text-sm text-muted-foreground mt-1">Attendance</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="p-0">
            {attendance.records.length === 0 ? (
              <p className="text-center py-10 text-muted-foreground">No attendance records</p>
            ) : (
              <div className="divide-y">
                {attendance.records.map((r) => (
                  <div key={r.id} className="flex items-center justify-between px-4 py-3">
                    <span className="text-sm text-foreground">{formatDate(r.date)}</span>
                    <Badge
                      className={cn(
                        r.status === "PRESENT" && "bg-green-100 text-green-800 hover:bg-green-100",
                        r.status === "ABSENT" && "bg-red-100 text-red-800 hover:bg-red-100",
                        r.status === "LATE" && "bg-amber-100 text-amber-800 hover:bg-amber-100"
                      )}
                    >
                      {r.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Marks */}
      <TabsContent value="marks">
        <Card>
          <CardContent className="p-0">
            {marks.length === 0 ? (
              <p className="text-center py-10 text-muted-foreground">No marks recorded yet</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Exam</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Marks / Max</TableHead>
                    <TableHead>Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {marks.map((m) => {
                    const grade = m.grade || calculateGrade(m.marksObtained, m.maxMarks);
                    const gradeColor = getGradeColor(grade);
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{m.examName}</TableCell>
                        <TableCell>{m.subjectName}</TableCell>
                        <TableCell>
                          {m.marksObtained} / {m.maxMarks}
                        </TableCell>
                        <TableCell>
                          <Badge className={cn("text-xs", gradeColor)}>
                            {grade}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Fees */}
      <TabsContent value="fees">
        <Card>
          <CardContent className="p-0">
            {fees.length === 0 ? (
              <p className="text-center py-10 text-muted-foreground">No fee records</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fee Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Due Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fees.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-medium">{f.feeType}</TableCell>
                      <TableCell>{formatCurrency(f.amount)}</TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            f.status === "PAID" && "bg-green-100 text-green-800 hover:bg-green-100",
                            f.status === "PENDING" && "bg-amber-100 text-amber-800 hover:bg-amber-100",
                            f.status === "OVERDUE" && "bg-red-100 text-red-800 hover:bg-red-100"
                          )}
                        >
                          {f.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatDate(f.dueDate)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
