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
import { Loader2 } from "lucide-react";

const feeSchema = z.object({
  name: z.string().min(1, "Fee name is required"),
  feeType: z.string().min(1, "Fee type is required"),
  amount: z.string().min(1, "Amount is required"),
  frequency: z.string().min(1, "Frequency is required"),
  academicYearId: z.string().min(1, "Academic year is required"),
  classId: z.string().optional(),
  dueDate: z.string().optional(),
  lateFinePerDay: z.string().optional(),
});

type FormData = z.infer<typeof feeSchema>;

interface Props {
  classes: { id: string; name: string }[];
  academicYears: { id: string; name: string; isCurrent: boolean }[];
  schoolCode: string;
}

const FEE_TYPES = [
  { value: "TUITION", label: "Tuition Fee" },
  { value: "BOOKS", label: "Books & Stationery" },
  { value: "TRANSPORT", label: "Transport / Bus Fee" },
  { value: "UNIFORM", label: "Uniform" },
  { value: "ACTIVITY", label: "Extra-curricular Activities" },
  { value: "EXAM", label: "Examination Fee" },
  { value: "CAUTION_DEPOSIT", label: "Caution Deposit" },
  { value: "ADMISSION", label: "Admission Fee" },
  { value: "MISCELLANEOUS", label: "Miscellaneous" },
];

const FREQUENCIES = [
  { value: "ONE_TIME", label: "One-Time" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly (3 months)" },
  { value: "HALF_YEARLY", label: "Half-Yearly (6 months)" },
  { value: "ANNUAL", label: "Annual" },
];

export default function AddFeeStructureForm({ classes, academicYears, schoolCode }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const currentYear = academicYears.find((y) => y.isCurrent);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(feeSchema),
    defaultValues: {
      feeType: "TUITION",
      frequency: "MONTHLY",
      academicYearId: currentYear?.id ?? "",
    },
  });

  async function onSubmit(data: FormData) {
    setError("");
    try {
      const res = await fetch("/api/v1/finance/fee-structure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          feeType: data.feeType,
          amount: parseFloat(data.amount),
          frequency: data.frequency,
          academicYearId: data.academicYearId,
          classId: data.classId || undefined,
          dueDate: data.dueDate || undefined,
          lateFinePerDay: data.lateFinePerDay ? parseFloat(data.lateFinePerDay) : undefined,
        }),
      });

      if (res.ok) {
        router.push(`/schools/${schoolCode}/finance/fees`);
      } else {
        const d = await res.json();
        setError(d.error ?? "Failed to create fee structure");
      }
    } catch {
      setError("Something went wrong");
    }
  }

  const selectClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fee Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fee Name *</Label>
              <Input {...register("name")} placeholder="e.g. Tuition Fee - Class 10" />
              {errors.name && <p className="text-sm text-red-600">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Fee Type *</Label>
              <select {...register("feeType")} className={selectClass}>
                {FEE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Amount (INR) *</Label>
              <Input type="number" step="0.01" {...register("amount")} placeholder="5000" />
              {errors.amount && <p className="text-sm text-red-600">{errors.amount.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Frequency *</Label>
              <select {...register("frequency")} className={selectClass}>
                {FREQUENCIES.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Academic Year *</Label>
              <select {...register("academicYearId")} className={selectClass}>
                <option value="">Select year...</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? " (Current)" : ""}</option>
                ))}
              </select>
              {errors.academicYearId && <p className="text-sm text-red-600">{errors.academicYearId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Class (optional)</Label>
              <select {...register("classId")} className={selectClass}>
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">Leave empty to apply to all classes</p>
            </div>
            <div className="space-y-2">
              <Label>Due Date</Label>
              <Input type="date" {...register("dueDate")} />
            </div>
            <div className="space-y-2">
              <Label>Late Fine Per Day (INR)</Label>
              <Input type="number" step="0.01" {...register("lateFinePerDay")} placeholder="50" />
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
          {isSubmitting ? "Creating..." : "Create Fee Structure"}
        </Button>
      </div>
    </form>
  );
}
