"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface AddStaffFormProps {
  schoolCode: string;
}

interface FormData {
  name: string;
  email: string;
  phone: string;
  role: string;
  department: string;
  designation: string;
  qualification: string;
  dateOfBirth: string;
  joiningDate: string;
  employmentType: string;
  baseSalary: string;
}

const EMPTY: FormData = {
  name: "",
  email: "",
  phone: "",
  role: "PROFESSOR",
  department: "",
  designation: "",
  qualification: "",
  dateOfBirth: "",
  joiningDate: new Date().toISOString().slice(0, 10),
  employmentType: "FULL_TIME",
  baseSalary: "",
};

export default function AddStaffForm({ schoolCode }: AddStaffFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormData>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function update(key: keyof FormData, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const res = await fetch("/api/v1/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        baseSalary: parseFloat(form.baseSalary) || 0,
      }),
    });

    if (res.ok) {
      setSuccess("Staff member added successfully!");
      setTimeout(() => router.push(`/schools/${schoolCode}/staff`), 1500);
    } else {
      const d = (await res.json()) as { error?: string };
      setError(d.error ?? "Failed to create staff member");
    }
    setSaving(false);
  }

  const inputClass =
    "w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors";
  const labelClass = "block text-sm font-medium text-foreground mb-1";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Personal Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Name *</label>
              <input
                required
                type="text"
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder="Full name"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Phone *</label>
              <input
                required
                type="tel"
                maxLength={10}
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
                placeholder="9876543210"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Role *</label>
              <select
                required
                value={form.role}
                onChange={(e) => update("role", e.target.value)}
                className={inputClass}
              >
                <option value="PROFESSOR">Professor</option>
                <option value="SUPPORT_STAFF">Support Staff</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Date of Birth *</label>
              <input
                required
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => update("dateOfBirth", e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Qualification</label>
              <input
                type="text"
                value={form.qualification}
                onChange={(e) => update("qualification", e.target.value)}
                placeholder="B.Ed, M.Sc, etc."
                className={inputClass}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Employment Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => update("department", e.target.value)}
                placeholder="Science, Commerce, Arts..."
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Designation</label>
              <input
                type="text"
                value={form.designation}
                onChange={(e) => update("designation", e.target.value)}
                placeholder="Senior Teacher, HOD..."
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Joining Date *</label>
              <input
                required
                type="date"
                value={form.joiningDate}
                onChange={(e) => update("joiningDate", e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Employment Type *</label>
              <select
                required
                value={form.employmentType}
                onChange={(e) => update("employmentType", e.target.value)}
                className={inputClass}
              >
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="CONTRACT">Contract</option>
                <option value="VISITING">Visiting</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Base Salary (per month) *</label>
              <input
                required
                type="number"
                min="0"
                step="100"
                value={form.baseSalary}
                onChange={(e) => update("baseSalary", e.target.value)}
                placeholder="25000"
                className={inputClass}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="flex gap-4">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={saving} className="flex-1">
          {saving ? "Adding Staff..." : "Add Staff Member"}
        </Button>
      </div>
    </form>
  );
}
