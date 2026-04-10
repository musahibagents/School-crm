"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
// Alert component inline since @/components/ui/alert may not exist
function Alert({ children, className, variant }: { children: React.ReactNode; className?: string; variant?: string }) {
  return <div className={cn("rounded-lg border p-4", variant === "destructive" && "border-red-200 bg-red-50 text-red-800", className)}>{children}</div>;
}
function AlertDescription({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("text-sm", className)}>{children}</div>;
}
import { Loader2, Save, Lock, AlertCircle } from "lucide-react";
import { calculateGrade, getGradeColor } from "@/lib/utils";

interface Exam {
  id: string;
  name: string;
  examType: string;
  isPublished: boolean;
}

interface Section {
  id: string;
  name: string;
}

interface Subject {
  id: string;
  name: string;
  code: string;
  maxMarks: number;
  classId: string;
  className: string;
  sections: Section[];
}

interface StudentMark {
  studentId: string;
  name: string;
  rollNumber: string | null;
  admissionNumber: string;
  markId: string | null;
  marksObtained: number | null;
  maxMarks: number;
  grade: string | null;
  remarks: string | null;
}

interface Props {
  exams: Exam[];
  subjects: Subject[];
  schoolCode: string;
}

export default function MarksClient({ exams, subjects, schoolCode }: Props) {
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [students, setStudents] = useState<StudentMark[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectedExam = exams.find((e) => e.id === selectedExamId);
  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId);
  const sections = selectedSubject?.sections || [];
  const isLocked = selectedExam?.isPublished === true;

  const fetchStudents = useCallback(async () => {
    if (!selectedExamId || !selectedSubjectId || !selectedSectionId) return;

    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const res = await fetch(
        `/api/v1/marks?examId=${selectedExamId}&subjectId=${selectedSubjectId}&sectionId=${selectedSectionId}`
      );
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to fetch students");
      }
      const data = await res.json();
      setStudents(data.data || []);
    } catch (err: any) {
      setError(err.message);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [selectedExamId, selectedSubjectId, selectedSectionId]);

  useEffect(() => {
    if (selectedExamId && selectedSubjectId && selectedSectionId) {
      fetchStudents();
    } else {
      setStudents([]);
    }
  }, [selectedExamId, selectedSubjectId, selectedSectionId, fetchStudents]);

  // Reset dependent filters
  useEffect(() => {
    setSelectedSectionId("");
    setStudents([]);
  }, [selectedSubjectId]);

  const updateMark = (index: number, field: "marksObtained" | "remarks", value: any) => {
    setStudents((prev) => {
      const updated = [...prev];
      if (field === "marksObtained") {
        const num = value === "" ? null : Number(value);
        updated[index] = {
          ...updated[index],
          marksObtained: num,
          grade:
            num !== null && num >= 0
              ? calculateGrade(num, updated[index].maxMarks)
              : null,
        };
      } else {
        updated[index] = { ...updated[index], remarks: value || null };
      }
      return updated;
    });
  };

  const handleSaveAll = async () => {
    if (isLocked) return;
    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await fetch("/api/v1/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId: selectedExamId,
          subjectId: selectedSubjectId,
          sectionId: selectedSectionId,
          marks: students
            .filter((s) => s.marksObtained !== null)
            .map((s) => ({
              studentId: s.studentId,
              marksObtained: s.marksObtained,
              maxMarks: s.maxMarks,
              grade: s.grade,
              remarks: s.remarks,
            })),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save marks");
      }

      setSuccessMessage("Marks saved successfully!");
      await fetchStudents();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <Label>Subject</Label>
              <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.className})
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
                disabled={!selectedSubjectId || sections.length === 0}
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
          </div>
        </CardContent>
      </Card>

      {/* Locked notice */}
      {isLocked && students.length > 0 && (
        <Alert>
          <Lock className="h-4 w-4" />
          <AlertDescription>
            This exam has been published. Marks are locked and cannot be edited.
          </AlertDescription>
        </Alert>
      )}

      {/* Error / Success */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {successMessage && (
        <Alert>
          <AlertDescription className="text-green-700">{successMessage}</AlertDescription>
        </Alert>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Prompt to select filters */}
      {!loading && (!selectedExamId || !selectedSubjectId || !selectedSectionId) && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-muted-foreground">
              Select an exam, subject, and section to view and enter marks.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Students table */}
      {!loading && students.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Roll No</TableHead>
                  <TableHead>Student Name</TableHead>
                  <TableHead className="w-24">Max Marks</TableHead>
                  <TableHead className="w-32">Marks Obtained</TableHead>
                  <TableHead className="w-20">Grade</TableHead>
                  <TableHead className="w-48">Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student, idx) => {
                  const grade =
                    student.marksObtained !== null
                      ? calculateGrade(student.marksObtained, student.maxMarks)
                      : null;
                  return (
                    <TableRow key={student.studentId}>
                      <TableCell className="font-mono text-sm">
                        {student.rollNumber || "-"}
                      </TableCell>
                      <TableCell className="font-medium">{student.name}</TableCell>
                      <TableCell>{student.maxMarks}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          max={student.maxMarks}
                          value={student.marksObtained ?? ""}
                          onChange={(e) =>
                            updateMark(idx, "marksObtained", e.target.value)
                          }
                          disabled={isLocked}
                          className="w-24"
                        />
                      </TableCell>
                      <TableCell>
                        {grade && (
                          <span
                            className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${getGradeColor(grade)}`}
                          >
                            {grade}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          value={student.remarks || ""}
                          onChange={(e) =>
                            updateMark(idx, "remarks", e.target.value)
                          }
                          disabled={isLocked}
                          placeholder="Optional"
                          className="w-44"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>

          {!isLocked && (
            <div className="flex justify-end p-4 border-t">
              <Button onClick={handleSaveAll} disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save All
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* No students found */}
      {!loading &&
        selectedExamId &&
        selectedSubjectId &&
        selectedSectionId &&
        students.length === 0 &&
        !error && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-muted-foreground">
                No students found for the selected section.
              </p>
            </CardContent>
          </Card>
        )}
    </div>
  );
}
