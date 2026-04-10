"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Loader2, Download, FileText } from "lucide-react";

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

interface StudentReport {
  studentId: string;
  name: string;
  rollNumber: string | null;
  totalMarks: number;
  maxTotal: number;
  percentage: number;
  rank: number;
}

interface Props {
  classes: ClassItem[];
  exams: Exam[];
  schoolCode: string;
}

export default function ReportCardsClient({ classes, exams, schoolCode }: Props) {
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedExamId, setSelectedExamId] = useState("");
  const [students, setStudents] = useState<StudentReport[]>([]);
  const [loading, setLoading] = useState(false);

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const sections = selectedClass?.sections || [];

  useEffect(() => {
    setSelectedSectionId("");
  }, [selectedClassId]);

  const fetchReports = useCallback(async () => {
    if (!selectedClassId || !selectedSectionId || !selectedExamId) return;

    setLoading(true);
    try {
      const res = await fetch(
        `/api/v1/marks/report-cards?classId=${selectedClassId}&sectionId=${selectedSectionId}&examId=${selectedExamId}`
      );
      if (res.ok) {
        const data = await res.json();
        setStudents(data.data || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [selectedClassId, selectedSectionId, selectedExamId]);

  useEffect(() => {
    if (selectedClassId && selectedSectionId && selectedExamId) {
      fetchReports();
    } else {
      setStudents([]);
    }
  }, [selectedClassId, selectedSectionId, selectedExamId, fetchReports]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
          </div>
        </CardContent>
      </Card>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {!loading && !selectedClassId && !selectedSectionId && !selectedExamId && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              Select class, section, and exam to view report cards.
            </p>
          </CardContent>
        </Card>
      )}

      {!loading && students.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Rank</TableHead>
                  <TableHead>Student Name</TableHead>
                  <TableHead className="w-32">Total Marks</TableHead>
                  <TableHead className="w-28">Percentage</TableHead>
                  <TableHead className="w-28">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.studentId}>
                    <TableCell className="font-mono font-semibold">
                      #{student.rank}
                    </TableCell>
                    <TableCell className="font-medium">{student.name}</TableCell>
                    <TableCell>
                      {student.totalMarks} / {student.maxTotal}
                    </TableCell>
                    <TableCell>{student.percentage.toFixed(1)}%</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" disabled>
                        <Download className="h-4 w-4 mr-1" />
                        PDF
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {!loading &&
        selectedClassId &&
        selectedSectionId &&
        selectedExamId &&
        students.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-muted-foreground">
                No marks data found for the selected filters.
              </p>
            </CardContent>
          </Card>
        )}
    </div>
  );
}
