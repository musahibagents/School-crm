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

const inquirySchema = z.object({
  studentName: z.string().min(1, "Student name is required"),
  dateOfBirth: z.string().optional(),
  targetClass: z.string().min(1, "Target class is required"),
  boardType: z.string().optional(),
  parentName: z.string().min(1, "Parent name is required"),
  parentPhone: z.string().min(10, "Valid phone number required"),
  parentEmail: z.string().email().optional().or(z.literal("")),
  previousSchool: z.string().optional(),
  previousPercentage: z.string().optional(),
  source: z.string().min(1, "Lead source is required"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof inquirySchema>;

interface Props {
  classes: { id: string; name: string; boardType: string }[];
  schoolCode: string;
}

export default function AddInquiryForm({ classes, schoolCode }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(inquirySchema),
    defaultValues: {
      source: "WALK_IN",
      priority: "MEDIUM",
    },
  });

  async function onSubmit(data: FormData) {
    setError("");
    try {
      const res = await fetch("/api/v1/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        router.push(`/schools/${schoolCode}/admissions`);
      } else {
        const d = await res.json();
        setError(d.error ?? "Failed to create inquiry");
      }
    } catch {
      setError("Something went wrong");
    }
  }

  const selectClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Student Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Student Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Student Name *</Label>
              <Input {...register("studentName")} placeholder="Full name" />
              {errors.studentName && <p className="text-sm text-red-600">{errors.studentName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Date of Birth</Label>
              <Input type="date" {...register("dateOfBirth")} />
            </div>
            <div className="space-y-2">
              <Label>Applying for Class *</Label>
              <select {...register("targetClass")} className={selectClass}>
                <option value="">Select class...</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
              {errors.targetClass && <p className="text-sm text-red-600">{errors.targetClass.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Board</Label>
              <select {...register("boardType")} className={selectClass}>
                <option value="">Select board...</option>
                <option value="CBSE">CBSE</option>
                <option value="ICSE">ICSE</option>
                <option value="STATE">State Board</option>
                <option value="IB">IB</option>
                <option value="IGCSE">IGCSE</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Previous School */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Previous School Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Previous School Name</Label>
              <Input {...register("previousSchool")} placeholder="Name of previous school" />
            </div>
            <div className="space-y-2">
              <Label>Previous Percentage / CGPA</Label>
              <Input {...register("previousPercentage")} placeholder="e.g. 85% or 8.5 CGPA" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Parent / Guardian */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parent / Guardian</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Parent Name *</Label>
              <Input {...register("parentName")} placeholder="Parent/Guardian name" />
              {errors.parentName && <p className="text-sm text-red-600">{errors.parentName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Phone *</Label>
              <Input {...register("parentPhone")} maxLength={10} placeholder="9876543210" />
              {errors.parentPhone && <p className="text-sm text-red-600">{errors.parentPhone.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" {...register("parentEmail")} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lead Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lead Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Source *</Label>
              <select {...register("source")} className={selectClass}>
                <option value="WALK_IN">Walk-in</option>
                <option value="ONLINE">Online</option>
                <option value="REFERRAL">Referral</option>
                <option value="ADVERTISEMENT">Advertisement</option>
                <option value="SOCIAL_MEDIA">Social Media</option>
                <option value="SCHOOL_EVENT">School Event</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <select {...register("priority")} className={selectClass}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Notes</Label>
              <Textarea {...register("notes")} placeholder="Any additional notes about this inquiry..." rows={3} />
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="flex gap-4">
        <Button type="button" variant="outline" className="flex-1" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" className="flex-1" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {isSubmitting ? "Creating..." : "Create Inquiry"}
        </Button>
      </div>
    </form>
  );
}
