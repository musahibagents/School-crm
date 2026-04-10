"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Loader2,
  Printer,
  ArrowLeft,
  GraduationCap,
  Trophy,
  TrendingUp,
} from "lucide-react";
import { getGradeColor } from "@/lib/utils";

interface Section {
  id: string;
  name: string;
}

interface ClassItem {
  id: string;
  name: string;
  sections: Section[];
}

interface Exam {
  id: string;
  name: string;
  examType: string;
}

interface SubjectMark {
  subjectName: string;
  subjectCode: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
  gradePoint: number;
  classAverage: number;
}

interface CoScholasticItem {
  activity: string;
  grade: string;
  remarks: string | null;
}

interface ReportCardData {
  student: {
    id: string;
    name: string;
    admissionNumber: string;
    rollNumber: string | null;
    className: string;
    sectionName: string;
    dateOfBirth: string;
  };
  marks: SubjectMark[];
  totalMarks: number;
  maxTotal: number;
  percentage: number;
  overallGrade: string;
  rank: number;
  totalStudents: number;
  coScholastic: CoScholasticItem[];
  teacherRemark: string | null;
}

interface Props {
  classes: ClassItem[];
  exams: Exam[];
  schoolCode: string;
}

export default function ReportCardView({ classes, exams, schoolCode }: Props) {
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");

  const [students, setStudents] = useState<
    { id: string; name: string; rollNumber: string | null }[]
  >([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [reportCard, setReportCard] = useState<ReportCardData | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const sections = selectedClass?.sections || [];

  useEffect(() => {
    setSelectedSectionId("");
    setStudents([]);
    setSelectedStudentId("");
    setReportCard(null);
  }, [selectedClassId]);

  useEffect(() => {
    setSelectedStudentId("");
    setReportCard(null);
  }, [selectedSectionId, selectedExamId]);

  // Fetch students when class + section selected
  const fetchStudents = useCallback(async () => {
    if (!selectedClassId || !selectedSectionId) return;
    setLoadingStudents(true);
    try {
      const params = new URLSearchParams({
        classId: selectedClassId,
        sectionId: selectedSectionId,
      });
      const res = await fetch(`/api/v1/students?${params}&pageSize=200&isActive=true`);
      if (res.ok) {
        const data = await res.json();
        setStudents(
          (data.data || []).map((s: { id: string; name: string; rollNumber: string | null }) => ({
            id: s.id,
            name: s.name,
            rollNumber: s.rollNumber,
          }))
        );
      }
    } catch {
      // ignore
    } finally {
      setLoadingStudents(false);
    }
  }, [selectedClassId, selectedSectionId]);

  useEffect(() => {
    if (selectedClassId && selectedSectionId) {
      fetchStudents();
    }
  }, [selectedClassId, selectedSectionId, fetchStudents]);

  // Fetch report card when student + exam selected
  const fetchReportCard = useCallback(async () => {
    if (!selectedStudentId || !selectedExamId) return;
    setLoadingReport(true);
    setReportCard(null);
    try {
      const params = new URLSearchParams({
        studentId: selectedStudentId,
        examId: selectedExamId,
      });
      const res = await fetch(`/api/v1/marks/report-card-detail?${params}`);
      if (res.ok) {
        const data = await res.json();
        setReportCard(data.data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingReport(false);
    }
  }, [selectedStudentId, selectedExamId]);

  useEffect(() => {
    if (selectedStudentId && selectedExamId) {
      fetchReportCard();
    }
  }, [selectedStudentId, selectedExamId, fetchReportCard]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="print:hidden">
        <CardHeader>
          <CardTitle className="text-base">Select Student & Exam</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Class</Label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Section</Label>
              <Select
                value={selectedSectionId}
                onValueChange={setSelectedSectionId}
                disabled={!selectedClassId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Exam</Label>
              <Select value={selectedExamId} onValueChange={setSelectedExamId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select exam" />
                </SelectTrigger>
                <SelectContent>
                  {exams.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name} ({e.examType})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Student</Label>
              <Select
                value={selectedStudentId}
                onValueChange={setSelectedStudentId}
                disabled={!selectedSectionId || loadingStudents}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingStudents ? "Loading..." : "Select student"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                      {s.rollNumber ? ` (${s.rollNumber})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loading */}
      {loadingReport && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Report Card */}
      {!loadingReport && reportCard && (
        <div className="space-y-4" id="report-card-printable">
          {/* Print button */}
          <div className="flex justify-end print:hidden">
            <Button onClick={handlePrint} variant="outline" size="sm">
              <Printer className="h-4 w-4 mr-2" />
              Print Report Card
            </Button>
          </div>

          {/* Student Header */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold">{reportCard.student.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    Admission No: {reportCard.student.admissionNumber}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Class: {reportCard.student.className} -{" "}
                    {reportCard.student.sectionName}
                    {reportCard.student.rollNumber &&
                      ` | Roll No: ${reportCard.student.rollNumber}`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    DOB: {reportCard.student.dateOfBirth}
                  </p>
                </div>

                <div className="flex gap-3">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <Trophy className="h-5 w-5 mx-auto mb-1 text-amber-600" />
                    <p className="text-xs text-muted-foreground">Rank</p>
                    <p className="text-lg font-bold">
                      {reportCard.rank}/{reportCard.totalStudents}
                    </p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <TrendingUp className="h-5 w-5 mx-auto mb-1 text-blue-600" />
                    <p className="text-xs text-muted-foreground">Percentage</p>
                    <p className="text-lg font-bold">
                      {reportCard.percentage.toFixed(1)}%
                    </p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <GraduationCap className="h-5 w-5 mx-auto mb-1 text-emerald-600" />
                    <p className="text-xs text-muted-foreground">Grade</p>
                    <Badge className={getGradeColor(reportCard.overallGrade)}>
                      {reportCard.overallGrade}
                    </Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Subject-wise Marks Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Scholastic Performance (CBSE 9-Point Grading)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead className="text-center w-24">
                      Marks Obtained
                    </TableHead>
                    <TableHead className="text-center w-24">
                      Max Marks
                    </TableHead>
                    <TableHead className="text-center w-20">Grade</TableHead>
                    <TableHead className="text-center w-24">
                      Grade Point
                    </TableHead>
                    <TableHead className="text-center w-28">
                      Class Avg
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportCard.marks.map((mark) => (
                    <TableRow key={mark.subjectCode}>
                      <TableCell className="font-medium">
                        {mark.subjectName}
                        <span className="text-muted-foreground text-xs ml-1">
                          ({mark.subjectCode})
                        </span>
                      </TableCell>
                      <TableCell className="text-center font-mono">
                        {mark.marksObtained}
                      </TableCell>
                      <TableCell className="text-center font-mono text-muted-foreground">
                        {mark.maxMarks}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="secondary"
                          className={getGradeColor(mark.grade)}
                        >
                          {mark.grade}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-mono">
                        {mark.gradePoint}
                      </TableCell>
                      <TableCell className="text-center font-mono text-muted-foreground">
                        {mark.classAverage.toFixed(1)}
                      </TableCell>
                    </TableRow>
                  ))}

                  {/* Total Row */}
                  <TableRow className="font-semibold bg-muted/30">
                    <TableCell>Total</TableCell>
                    <TableCell className="text-center font-mono">
                      {reportCard.totalMarks}
                    </TableCell>
                    <TableCell className="text-center font-mono">
                      {reportCard.maxTotal}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="secondary"
                        className={getGradeColor(reportCard.overallGrade)}
                      >
                        {reportCard.overallGrade}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center font-mono">
                      {reportCard.marks.length > 0
                        ? (
                            reportCard.marks.reduce(
                              (s, m) => s + m.gradePoint,
                              0
                            ) / reportCard.marks.length
                          ).toFixed(1)
                        : "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      {reportCard.percentage.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Co-Scholastic Grades */}
          {reportCard.coScholastic.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Co-Scholastic Areas
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Activity</TableHead>
                      <TableHead className="text-center w-20">Grade</TableHead>
                      <TableHead>Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reportCard.coScholastic.map((item) => (
                      <TableRow key={item.activity}>
                        <TableCell className="font-medium">
                          {item.activity}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            variant="secondary"
                            className={getGradeColor(item.grade)}
                          >
                            {item.grade}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {item.remarks || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Teacher Remarks */}
          {reportCard.teacherRemark && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Teacher&apos;s Remarks
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm italic text-muted-foreground">
                  &quot;{reportCard.teacherRemark}&quot;
                </p>
              </CardContent>
            </Card>
          )}

          {/* CBSE Grade Scale Reference */}
          <Card className="print:break-before-avoid">
            <CardHeader>
              <CardTitle className="text-base">
                CBSE 9-Point Grading Scale
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
                {[
                  { grade: "A1", range: "91-100", gp: 10 },
                  { grade: "A2", range: "81-90", gp: 9 },
                  { grade: "B1", range: "71-80", gp: 8 },
                  { grade: "B2", range: "61-70", gp: 7 },
                  { grade: "C1", range: "51-60", gp: 6 },
                  { grade: "C2", range: "41-50", gp: 5 },
                  { grade: "D", range: "33-40", gp: 4 },
                  { grade: "E1", range: "21-32", gp: 0 },
                  { grade: "E2", range: "0-20", gp: 0 },
                ].map((item) => (
                  <div
                    key={item.grade}
                    className="text-center p-2 rounded border"
                  >
                    <Badge
                      variant="secondary"
                      className={getGradeColor(item.grade)}
                    >
                      {item.grade}
                    </Badge>
                    <p className="text-xs text-muted-foreground mt-1">
                      {item.range}%
                    </p>
                    <p className="text-xs font-medium">GP: {item.gp}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Empty state */}
      {!loadingReport && !reportCard && selectedStudentId && selectedExamId && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-muted-foreground">
              No marks data found for this student and exam.
            </p>
          </CardContent>
        </Card>
      )}

      {!loadingReport &&
        !reportCard &&
        (!selectedStudentId || !selectedExamId) && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <GraduationCap className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                Select class, section, exam, and student to view the detailed
                report card.
              </p>
            </CardContent>
          </Card>
        )}
    </div>
  );
}
