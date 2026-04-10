"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface FormData {
  studentName: string;
  dateOfBirth: string;
  targetClass: string;
  previousSchool: string;
  previousPercentage: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  address: string;
  source: string;
}

const CLASS_OPTIONS = [
  "Nursery", "LKG", "UKG",
  ...Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`),
];

export default function PublicAdmissionForm() {
  const params = useParams();
  const schoolCode = params.schoolCode as string;

  const [form, setForm] = useState<FormData>({
    studentName: "",
    dateOfBirth: "",
    targetClass: "",
    previousSchool: "",
    previousPercentage: "",
    parentName: "",
    parentPhone: "",
    parentEmail: "",
    address: "",
    source: "WEBSITE",
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [schoolName, setSchoolName] = useState(schoolCode);

  // Fetch school name on mount
  useState(() => {
    fetch(`/api/public/school-info/${schoolCode}`)
      .then((r) => r.json())
      .then((d) => d.name && setSchoolName(d.name))
      .catch(() => {});
  });

  function update(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!form.studentName || !form.targetClass || !form.parentName || !form.parentPhone) {
      setError("Please fill all required fields.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(form.parentPhone)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/public/admission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          schoolCode,
          previousPercentage: form.previousPercentage
            ? parseFloat(form.previousPercentage)
            : undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to submit. Please try again.");
        return;
      }

      setSubmitted(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">Application Submitted!</h2>
          <p className="text-gray-600 text-sm">
            Thank you for your interest in {schoolName}. Our admissions team will
            contact you on <strong>{form.parentPhone}</strong> within 2-3 working days.
          </p>
          <p className="text-xs text-gray-400 mt-4">
            Application reference will be shared via SMS.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="w-full max-w-lg mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border p-6 sm:p-8">
          <div className="text-center mb-6">
            <h1 className="text-xl font-bold text-foreground">{schoolName}</h1>
            <p className="text-sm text-gray-500 mt-1">Admission Inquiry Form</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Student Details */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-gray-800 mb-2">
                Student Details
              </legend>

              <div>
                <label className="block text-sm text-gray-700 mb-1">
                  Student Full Name <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  value={form.studentName}
                  onChange={(e) => update("studentName", e.target.value)}
                  required
                  className=""
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Date of Birth</label>
                  <Input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => update("dateOfBirth", e.target.value)}
                    className=""
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Applying For <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={form.targetClass}
                    onChange={(e) => update("targetClass", e.target.value)}
                    required
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  >
                    <option value="">Select class</option>
                    {CLASS_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Previous School</label>
                  <Input
                    type="text"
                    value={form.previousSchool}
                    onChange={(e) => update("previousSchool", e.target.value)}
                    className=""
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Previous %</label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={form.previousPercentage}
                    onChange={(e) => update("previousPercentage", e.target.value)}
                    className=""
                  />
                </div>
              </div>
            </fieldset>

            {/* Parent Details */}
            <fieldset className="space-y-3 pt-2">
              <legend className="text-sm font-semibold text-gray-800 mb-2">
                Parent / Guardian Details
              </legend>

              <div>
                <label className="block text-sm text-gray-700 mb-1">
                  Parent Name <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  value={form.parentName}
                  onChange={(e) => update("parentName", e.target.value)}
                  required
                  className=""
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 border border-r-0 border-gray-300 rounded-l-lg bg-gray-50 text-sm text-gray-500">
                      +91
                    </span>
                    <Input
                      type="tel"
                      value={form.parentPhone}
                      onChange={(e) => update("parentPhone", e.target.value.replace(/\D/g, "").slice(0, 10))}
                      required
                      pattern="[6-9][0-9]{9}"
                      placeholder="9876543210"
                      className="rounded-l-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Email</label>
                  <Input
                    type="email"
                    value={form.parentEmail}
                    onChange={(e) => update("parentEmail", e.target.value)}
                    className=""
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-700 mb-1">Address</label>
                <textarea
                  value={form.address}
                  onChange={(e) => update("address", e.target.value)}
                  rows={2}
                  className=""
                />
              </div>
            </fieldset>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full"
              size="lg"
            >
              {loading ? "Submitting..." : "Submit Admission Inquiry"}
            </Button>
          </form>

          <p className="text-xs text-gray-400 text-center mt-4">
            By submitting, you agree to be contacted by {schoolName} regarding admissions.
          </p>
        </div>
      </div>
    </div>
  );
}
