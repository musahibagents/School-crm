"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";

const addStudentSchema = z.object({
  name: z.string().min(1, "Name is required"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  bloodGroup: z.string().optional(),
  admissionNumber: z.string().min(1, "Admission number is required"),
  classId: z.string().min(1, "Class is required"),
  sectionId: z.string().min(1, "Section is required"),
  rollNumber: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  pincode: z.string().optional(),
  fatherName: z.string().optional(),
  motherName: z.string().optional(),
  parentName: z.string().min(1, "Parent/Guardian name is required"),
  parentPhone: z.string().min(10, "Valid 10-digit phone number required"),
  parentEmail: z.string().email().optional().or(z.literal("")),
  parentRelationship: z.enum(["FATHER", "MOTHER", "GUARDIAN", "GRANDPARENT"]),
});

type FormData = z.infer<typeof addStudentSchema>;

interface ClassOption {
  id: string;
  name: string;
  boardType: string;
  sections: { id: string; name: string }[];
}

interface Props {
  classes: ClassOption[];
  schoolCode: string;
  defaultBranchId: string;
}

export default function AddStudentForm({ classes, schoolCode, defaultBranchId }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(addStudentSchema),
    defaultValues: {
      gender: "MALE",
      parentRelationship: "FATHER",
    },
  });

  const selectedClassId = watch("classId");
  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const sections = selectedClass?.sections ?? [];

  async function onSubmit(data: FormData) {
    setError("");
    try {
      const res = await fetch("/api/v1/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          branchId: defaultBranchId,
          boardType: selectedClass?.boardType ?? "CBSE",
        }),
      });

      if (res.ok) {
        router.push(`/schools/${schoolCode}/students`);
      } else {
        const d = await res.json();
        setError(d.error ?? "Failed to create student");
      }
    } catch {
      setError("Something went wrong");
    }
  }

  const BLOOD_GROUPS = [
    "A_POS", "A_NEG", "B_POS", "B_NEG", "AB_POS", "AB_NEG", "O_POS", "O_NEG",
  ];

  function formatBloodGroup(bg: string) {
    return bg.replace("_", " ").replace("POS", "+").replace("NEG", "-");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Personal Information */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Personal Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Student Full Name *</Label>
              <Input id="name" {...register("name")} placeholder="Full name" />
              {errors.name && <p className="text-sm text-red-600">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="dateOfBirth">Date of Birth *</Label>
              <Input id="dateOfBirth" type="date" {...register("dateOfBirth")} />
              {errors.dateOfBirth && <p className="text-sm text-red-600">{errors.dateOfBirth.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="gender">Gender *</Label>
              <select id="gender" {...register("gender")} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="bloodGroup">Blood Group</Label>
              <select id="bloodGroup" {...register("bloodGroup")} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">Select...</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>{formatBloodGroup(bg)}</option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Academic Information */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Academic Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="admissionNumber">Admission Number *</Label>
              <Input id="admissionNumber" {...register("admissionNumber")} placeholder="e.g. ADM-2025-001" />
              {errors.admissionNumber && <p className="text-sm text-red-600">{errors.admissionNumber.message}</p>}
              <p className="text-xs text-muted-foreground">Legal ID printed on marksheets and certificates</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="rollNumber">Roll Number</Label>
              <Input id="rollNumber" {...register("rollNumber")} placeholder="e.g. 1" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="classId">Class *</Label>
              <select id="classId" {...register("classId")} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">Select class...</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {errors.classId && <p className="text-sm text-red-600">{errors.classId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sectionId">Section *</Label>
              <select id="sectionId" {...register("sectionId")} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">Select section...</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              {errors.sectionId && <p className="text-sm text-red-600">{errors.sectionId.message}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Address */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Address</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="address">Address</Label>
              <Textarea id="address" {...register("address")} placeholder="Full address" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input id="city" {...register("city")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pincode">Pincode</Label>
              <Input id="pincode" {...register("pincode")} maxLength={6} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Parent / Guardian Information */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parent / Guardian Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fatherName">Father&apos;s Name</Label>
              <Input id="fatherName" {...register("fatherName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="motherName">Mother&apos;s Name</Label>
              <Input id="motherName" {...register("motherName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentName">Primary Contact Name *</Label>
              <Input id="parentName" {...register("parentName")} placeholder="Primary guardian name" />
              {errors.parentName && <p className="text-sm text-red-600">{errors.parentName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentPhone">Contact Phone *</Label>
              <Input id="parentPhone" {...register("parentPhone")} maxLength={10} placeholder="9876543210" />
              {errors.parentPhone && <p className="text-sm text-red-600">{errors.parentPhone.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentEmail">Contact Email</Label>
              <Input id="parentEmail" type="email" {...register("parentEmail")} />
              {errors.parentEmail && <p className="text-sm text-red-600">{errors.parentEmail.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentRelationship">Relationship *</Label>
              <select id="parentRelationship" {...register("parentRelationship")} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="FATHER">Father</option>
                <option value="MOTHER">Mother</option>
                <option value="GUARDIAN">Guardian</option>
                <option value="GRANDPARENT">Grandparent</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Submit */}
      <div className="flex gap-4">
        <Button type="button" variant="outline" className="flex-1" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {isSubmitting ? "Adding..." : "Add Student"}
        </Button>
      </div>
    </form>
  );
}
