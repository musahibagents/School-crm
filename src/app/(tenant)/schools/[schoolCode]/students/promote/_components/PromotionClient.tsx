"use client";

import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Users,
  AlertTriangle,
} from "lucide-react";

interface ClassInfo {
  id: string;
  name: string;
  numericGrade: number;
  sections: { id: string; name: string }[];
}

interface AcademicYearInfo {
  id: string;
  name: string;
  isCurrent: boolean;
}

interface StudentRow {
  id: string;
  name: string;
  admissionNumber: string;
  uniqueId: string;
  rollNumber: string | null;
}

interface PromotionClientProps {
  tenantId: string;
  classes: ClassInfo[];
  academicYears: AcademicYearInfo[];
}

export function PromotionClient({
  tenantId,
  classes,
  academicYears,
}: PromotionClientProps) {
  // Step 1: Source selection
  const [fromClassId, setFromClassId] = useState("");
  const [fromAcademicYearId, setFromAcademicYearId] = useState(
    () => academicYears.find((y) => y.isCurrent)?.id ?? ""
  );

  // Step 2: Students
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Step 3: Target selection
  const [toClassId, setToClassId] = useState("");
  const [toSectionId, setToSectionId] = useState("");
  const [toAcademicYearId, setToAcademicYearId] = useState("");
  const [remarks, setRemarks] = useState("");

  // Step 4: Execution
  const [promoting, setPromoting] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    promoted?: number;
    error?: string;
  } | null>(null);

  const fromClass = classes.find((c) => c.id === fromClassId);
  const toClass = classes.find((c) => c.id === toClassId);

  const fetchStudents = useCallback(async () => {
    if (!fromClassId || !fromAcademicYearId) return;
    setLoadingStudents(true);
    setStudents([]);
    setSelectedIds(new Set());
    setResult(null);

    try {
      const params = new URLSearchParams({
        tenantId,
        classId: fromClassId,
      });
      const res = await fetch(`/api/v1/attendance?${params}&date=${new Date().toISOString().split("T")[0]}`);
      const data = await res.json();

      if (data.students) {
        const mapped: StudentRow[] = data.students.map((s: Record<string, unknown>) => ({
          id: s.id as string,
          name: s.name as string,
          admissionNumber: s.admissionNumber as string,
          uniqueId: s.uniqueId as string,
          rollNumber: (s.rollNumber as string | null) ?? null,
        }));
        setStudents(mapped);
        setSelectedIds(new Set(mapped.map((s) => s.id)));
      }
    } catch {
      setStudents([]);
    } finally {
      setLoadingStudents(false);
    }
  }, [fromClassId, fromAcademicYearId, tenantId]);

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === students.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(students.map((s) => s.id)));
    }
  };

  const handlePromote = async () => {
    if (selectedIds.size === 0 || !toClassId || !toAcademicYearId) return;

    setPromoting(true);
    setResult(null);

    try {
      const res = await fetch("/api/v1/students/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          fromClassId,
          toClassId,
          toSectionId: toSectionId || undefined,
          fromAcademicYearId,
          toAcademicYearId,
          studentIds: Array.from(selectedIds),
          remarks: remarks || undefined,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setResult({ success: true, promoted: data.promoted });
        // Clear students from list after successful promotion
        setStudents((prev) =>
          prev.filter((s) => !selectedIds.has(s.id))
        );
        setSelectedIds(new Set());
      } else {
        setResult({
          success: false,
          error: typeof data.error === "string" ? data.error : "Promotion failed",
        });
      }
    } catch {
      setResult({ success: false, error: "Network error. Please try again." });
    } finally {
      setPromoting(false);
    }
  };

  const canFetch = fromClassId && fromAcademicYearId;
  const canPromote =
    selectedIds.size > 0 &&
    toClassId &&
    toAcademicYearId &&
    fromClassId !== toClassId;

  return (
    <div className="space-y-6">
      {/* Step 1: Source Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Badge variant="outline" className="text-sm">
              Step 1
            </Badge>
            Select Source Class
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Academic Year</Label>
              <Select
                value={fromAcademicYearId}
                onValueChange={setFromAcademicYearId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select academic year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map((y) => (
                    <SelectItem key={y.id} value={y.id}>
                      {y.name}
                      {y.isCurrent ? " (Current)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>From Class</Label>
              <Select value={fromClassId} onValueChange={setFromClassId}>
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

            <div className="flex items-end">
              <Button
                onClick={fetchStudents}
                disabled={!canFetch || loadingStudents}
              >
                {loadingStudents ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Users className="h-4 w-4 mr-2" />
                )}
                Fetch Students
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Step 2: Student Selection */}
      {students.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Badge variant="outline" className="text-sm">
                  Step 2
                </Badge>
                Select Students ({selectedIds.size} of {students.length}{" "}
                selected)
              </span>
              <Button variant="outline" size="sm" onClick={toggleAll}>
                {selectedIds.size === students.length
                  ? "Deselect All"
                  : "Select All"}
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <input
                        type="checkbox"
                        checked={
                          selectedIds.size === students.length &&
                          students.length > 0
                        }
                        onChange={toggleAll}
                        className="h-4 w-4 rounded border-gray-300"
                      />
                    </TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Admission No.</TableHead>
                    <TableHead>Unique ID</TableHead>
                    <TableHead>Roll No.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((student) => (
                    <TableRow
                      key={student.id}
                      className="cursor-pointer"
                      onClick={() => toggleStudent(student.id)}
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(student.id)}
                          onChange={() => toggleStudent(student.id)}
                          className="h-4 w-4 rounded border-gray-300"
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        {student.name}
                      </TableCell>
                      <TableCell>{student.admissionNumber}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{student.uniqueId}</Badge>
                      </TableCell>
                      <TableCell>{student.rollNumber ?? "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Target Selection */}
      {students.length > 0 && selectedIds.size > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Badge variant="outline" className="text-sm">
                Step 3
              </Badge>
              Select Target Class
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Target Academic Year</Label>
                <Select
                  value={toAcademicYearId}
                  onValueChange={setToAcademicYearId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select academic year" />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears.map((y) => (
                      <SelectItem key={y.id} value={y.id}>
                        {y.name}
                        {y.isCurrent ? " (Current)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>To Class</Label>
                <Select value={toClassId} onValueChange={(v) => { setToClassId(v); setToSectionId(""); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select target class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes
                      .filter((c) => c.id !== fromClassId)
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Section (Optional)</Label>
                <Select
                  value={toSectionId}
                  onValueChange={setToSectionId}
                  disabled={!toClassId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    {toClass?.sections.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Remarks (Optional)</Label>
                <Textarea
                  placeholder="e.g., Year-end promotion 2024-25"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={1}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Confirm & Execute */}
      {canPromote && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Badge variant="outline" className="text-sm">
                Step 4
              </Badge>
              Confirm Promotion
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 text-sm bg-muted/50 rounded-lg p-4">
              <Badge>{fromClass?.name}</Badge>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <Badge variant="secondary">
                {toClass?.name}
                {toSectionId &&
                  toClass?.sections.find((s) => s.id === toSectionId)
                  ? ` - ${toClass.sections.find((s) => s.id === toSectionId)!.name}`
                  : ""}
              </Badge>
              <span className="text-muted-foreground ml-2">
                {selectedIds.size} student{selectedIds.size !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Button
                onClick={handlePromote}
                disabled={promoting}
                size="lg"
              >
                {promoting ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                )}
                Promote {selectedIds.size} Student
                {selectedIds.size !== 1 ? "s" : ""}
              </Button>
            </div>

            {/* Result */}
            {result && (
              <div
                className={`rounded-lg p-4 ${
                  result.success
                    ? "bg-green-50 border border-green-200 text-green-800"
                    : "bg-red-50 border border-red-200 text-red-800"
                }`}
              >
                {result.success ? (
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="font-medium">
                      Successfully promoted {result.promoted} student
                      {result.promoted !== 1 ? "s" : ""}.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5" />
                    <span className="font-medium">{result.error}</span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Empty state after fetch */}
      {!loadingStudents && students.length === 0 && fromClassId && (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <p className="text-lg font-medium">No students found.</p>
            <p className="text-sm mt-1">
              Click &quot;Fetch Students&quot; after selecting a class and
              academic year.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
