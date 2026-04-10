"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Percent, IndianRupee, Users, Award } from "lucide-react";
import { cn } from "@/lib/utils";

const FEE_TYPES = [
  "TUITION",
  "BOOKS",
  "TRANSPORT",
  "UNIFORM",
  "ACTIVITY",
  "EXAM",
  "CAUTION_DEPOSIT",
  "ADMISSION",
];

interface ConcessionData {
  id: string;
  name: string;
  type: "PERCENTAGE" | "FIXED_AMOUNT";
  value: number;
  applicableFeeTypes: string[];
  isActive: boolean;
  createdAt: string;
  studentCount: number;
  students: {
    id: string;
    studentId: string;
    studentName: string;
    admissionNumber: string | null;
    validFrom: string;
    validTo: string | null;
    remarks: string | null;
  }[];
}

interface StudentOption {
  id: string;
  name: string;
  admissionNumber: string | null;
}

interface Props {
  concessions: ConcessionData[];
  students: StudentOption[];
  schoolCode: string;
}

export default function ConcessionsClient({ concessions, students, schoolCode }: Props) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [type, setType] = useState<"PERCENTAGE" | "FIXED_AMOUNT">("PERCENTAGE");
  const [value, setValue] = useState("");
  const [selectedFeeTypes, setSelectedFeeTypes] = useState<string[]>([]);

  // Assign form state
  const [assignConcessionId, setAssignConcessionId] = useState("");
  const [assignStudentId, setAssignStudentId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [remarks, setRemarks] = useState("");

  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      (s.admissionNumber?.toLowerCase().includes(studentSearch.toLowerCase()) ?? false)
  );

  async function handleCreate() {
    if (!name || !value || selectedFeeTypes.length === 0) return;
    setLoading(true);
    try {
      const res = await fetch("/api/v1/fees/concessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type,
          value: parseFloat(value),
          applicableFeeTypes: selectedFeeTypes,
          isActive: true,
        }),
      });
      if (res.ok) {
        setCreateOpen(false);
        setName("");
        setValue("");
        setSelectedFeeTypes([]);
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleAssign() {
    if (!assignConcessionId || !assignStudentId || !validFrom) return;
    setLoading(true);
    try {
      const res = await fetch("/api/v1/fees/concessions/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: assignStudentId,
          concessionId: assignConcessionId,
          validFrom,
          validTo: validTo || undefined,
          remarks: remarks || undefined,
        }),
      });
      if (res.ok) {
        setAssignOpen(false);
        setAssignConcessionId("");
        setAssignStudentId("");
        setStudentSearch("");
        setValidFrom("");
        setValidTo("");
        setRemarks("");
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  function toggleFeeType(ft: string) {
    setSelectedFeeTypes((prev) =>
      prev.includes(ft) ? prev.filter((t) => t !== ft) : [...prev, ft]
    );
  }

  const totalStudents = concessions.reduce((sum, c) => sum + c.studentCount, 0);
  const activeConcessions = concessions.filter((c) => c.isActive).length;

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">
          Fee Concessions & Scholarships
        </h1>
        <div className="flex gap-2">
          <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Users className="h-4 w-4 mr-2" />
                Assign to Student
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Assign Concession to Student</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div>
                  <Label>Concession</Label>
                  <Select value={assignConcessionId} onValueChange={setAssignConcessionId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select concession" />
                    </SelectTrigger>
                    <SelectContent>
                      {concessions
                        .filter((c) => c.isActive)
                        .map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name} ({c.type === "PERCENTAGE" ? `${c.value}%` : `₹${c.value}`})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Search Student</Label>
                  <Input
                    placeholder="Search by name or admission number..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                  {studentSearch && (
                    <div className="mt-1 max-h-40 overflow-y-auto border rounded-md bg-white">
                      {filteredStudents.slice(0, 20).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className={cn(
                            "w-full text-left px-3 py-2 text-sm hover:bg-gray-50",
                            assignStudentId === s.id && "bg-blue-50 text-blue-700"
                          )}
                          onClick={() => {
                            setAssignStudentId(s.id);
                            setStudentSearch(s.name);
                          }}
                        >
                          {s.name}{" "}
                          {s.admissionNumber && (
                            <span className="text-muted-foreground">({s.admissionNumber})</span>
                          )}
                        </button>
                      ))}
                      {filteredStudents.length === 0 && (
                        <p className="px-3 py-2 text-sm text-muted-foreground">No students found</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Valid From</Label>
                    <Input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
                  </div>
                  <div>
                    <Label>Valid To (optional)</Label>
                    <Input type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} />
                  </div>
                </div>

                <div>
                  <Label>Remarks (optional)</Label>
                  <Textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Reason for concession..."
                    rows={2}
                  />
                </div>

                <Button
                  onClick={handleAssign}
                  disabled={loading || !assignConcessionId || !assignStudentId || !validFrom}
                  className="w-full"
                >
                  {loading ? "Assigning..." : "Assign Concession"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Create Concession
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create Fee Concession</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div>
                  <Label>Name</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Merit Scholarship, Sibling Discount"
                  />
                </div>

                <div>
                  <Label>Type</Label>
                  <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                      <SelectItem value="FIXED_AMOUNT">Fixed Amount (₹)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Value</Label>
                  <Input
                    type="number"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder={type === "PERCENTAGE" ? "e.g. 25" : "e.g. 5000"}
                    min="0"
                    step="0.01"
                  />
                </div>

                <div>
                  <Label>Applicable Fee Types</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {FEE_TYPES.map((ft) => (
                      <Badge
                        key={ft}
                        variant={selectedFeeTypes.includes(ft) ? "default" : "outline"}
                        className="cursor-pointer"
                        onClick={() => toggleFeeType(ft)}
                      >
                        {ft.replace(/_/g, " ")}
                      </Badge>
                    ))}
                  </div>
                </div>

                <Button
                  onClick={handleCreate}
                  disabled={loading || !name || !value || selectedFeeTypes.length === 0}
                  className="w-full"
                >
                  {loading ? "Creating..." : "Create Concession"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Concessions</p>
                <p className="text-2xl font-bold text-foreground mt-1">{concessions.length}</p>
              </div>
              <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-blue-100">
                <Award className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Concessions</p>
                <p className="text-2xl font-bold text-foreground mt-1">{activeConcessions}</p>
              </div>
              <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-emerald-100">
                <Percent className="h-6 w-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Students with Concessions</p>
                <p className="text-2xl font-bold text-foreground mt-1">{totalStudents}</p>
              </div>
              <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-purple-100">
                <Users className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {concessions.length === 0 ? (
          <div className="p-12 text-center">
            <Award className="h-10 w-10 mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm">No concessions created yet</p>
            <p className="text-gray-400 text-xs mt-1">
              Create your first concession or scholarship
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Fee Types</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Students</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {concessions.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {c.type === "PERCENTAGE" ? (
                        <Percent className="h-3 w-3 mr-1" />
                      ) : (
                        <IndianRupee className="h-3 w-3 mr-1" />
                      )}
                      {c.type === "PERCENTAGE" ? "Percentage" : "Fixed"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {c.type === "PERCENTAGE" ? `${c.value}%` : `₹${c.value.toLocaleString("en-IN")}`}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {c.applicableFeeTypes.map((ft) => (
                        <Badge key={ft} variant="secondary" className="text-xs">
                          {ft.replace(/_/g, " ")}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={cn(
                        "text-xs",
                        c.isActive
                          ? "bg-green-100 text-green-800 hover:bg-green-100"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-100"
                      )}
                    >
                      {c.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium">{c.studentCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  );
}
