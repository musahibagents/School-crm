"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface FormState {
  admissionNumber: string;
  dateOfBirth: string;
  fullName: string;
  graduationYear: string;
  currentInstitution: string;
  currentCity: string;
  linkedInUrl: string;
  email: string;
  password: string;
  confirmPassword: string;
}

type Step = "verify" | "details" | "success";

export default function AlumniRegisterPage() {
  const params = useParams<{ schoolCode: string }>();
  const router = useRouter();

  const [step, setStep] = useState<Step>("verify");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [form, setForm] = useState<FormState>({
    admissionNumber: "",
    dateOfBirth: "",
    fullName: "",
    graduationYear: String(new Date().getFullYear() - 1),
    currentInstitution: "",
    currentCity: "",
    linkedInUrl: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  function update(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Client-side validation
    if (!form.admissionNumber.trim()) {
      setError("Admission number is required");
      return;
    }
    if (!form.dateOfBirth) {
      setError("Date of birth is required");
      return;
    }
    if (!form.fullName.trim()) {
      setError("Full name is required");
      return;
    }
    if (!form.email.trim() || !form.email.includes("@")) {
      setError("Valid email is required");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    const graduationYear = parseInt(form.graduationYear, 10);
    if (isNaN(graduationYear) || graduationYear < 1950) {
      setError("Enter a valid graduation year");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/v1/alumni/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolCode: params.schoolCode,
          admissionNumber: form.admissionNumber.trim(),
          dateOfBirth: form.dateOfBirth,
          fullName: form.fullName.trim(),
          graduationYear,
          currentInstitution: form.currentInstitution.trim() || undefined,
          currentCity: form.currentCity.trim() || undefined,
          linkedInUrl: form.linkedInUrl.trim() || undefined,
          email: form.email.trim().toLowerCase(),
          password: form.password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (typeof data.error === "string") {
          setError(data.error);
        } else {
          setError("Registration failed. Please check your details and try again.");
        }
        return;
      }

      setStep("success");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (step === "success") {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-xl p-10 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">Registration Submitted!</h1>
          <p className="text-gray-500 text-sm leading-relaxed">
            Your alumni profile has been submitted for review. The school team will verify
            your profile and you will be notified once approved.
          </p>
          <div className="mt-6 space-y-3">
            <Link
              href={`/alumni/${params.schoolCode}/directory`}
              className="block w-full py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors"
            >
              Browse Alumni Directory
            </Link>
            <Link
              href={`/alumni/${params.schoolCode}`}
              className="block w-full py-3 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 py-12 px-6">
      <div className="max-w-lg mx-auto">
        {/* Back link */}
        <Link
          href={`/alumni/${params.schoolCode}`}
          className="text-sm text-blue-600 hover:text-blue-800 mb-6 inline-block"
        >
          ← Back to Alumni Portal
        </Link>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          <h1 className="text-2xl font-bold text-foreground mb-2">Alumni Registration</h1>
          <p className="text-gray-500 text-sm mb-6">
            Register using your admission number and date of birth to verify your identity.
          </p>

          {error && (
            <div className="mb-5 bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Identity verification fields */}
            <fieldset className="border border-blue-100 rounded-xl p-4 bg-blue-50/30">
              <legend className="text-xs font-semibold text-blue-600 uppercase tracking-wide px-1">
                Identity Verification
              </legend>
              <div className="space-y-4 mt-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Admission Number <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    value={form.admissionNumber}
                    onChange={(e) => update("admissionNumber", e.target.value)}
                    placeholder="e.g. ADM2019001"
                    
                    required
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    Your admission number as printed on school documents.
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date of Birth <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => update("dateOfBirth", e.target.value)}
                    
                    required
                  />
                </div>
              </div>
            </fieldset>

            {/* Personal details */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <Input
                type="text"
                value={form.fullName}
                onChange={(e) => update("fullName", e.target.value)}
                placeholder="Your full name"
                
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Graduation Year <span className="text-red-500">*</span>
              </label>
              <Input
                type="number"
                value={form.graduationYear}
                onChange={(e) => update("graduationYear", e.target.value)}
                min={1950}
                max={new Date().getFullYear() + 1}
                
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current Institution
                </label>
                <Input
                  type="text"
                  value={form.currentInstitution}
                  onChange={(e) => update("currentInstitution", e.target.value)}
                  placeholder="College or company"
                  
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current City
                </label>
                <Input
                  type="text"
                  value={form.currentCity}
                  onChange={(e) => update("currentCity", e.target.value)}
                  placeholder="e.g. Mumbai"
                  
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                LinkedIn URL{" "}
                <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <Input
                type="url"
                value={form.linkedInUrl}
                onChange={(e) => update("linkedInUrl", e.target.value)}
                placeholder="https://linkedin.com/in/yourname"
                
              />
            </div>

            {/* Account credentials */}
            <fieldset className="border border-gray-200 rounded-xl p-4">
              <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-1">
                Account
              </legend>
              <div className="space-y-4 mt-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => update("email", e.target.value)}
                    placeholder="you@example.com"
                    
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={form.password}
                        onChange={(e) => update("password", e.target.value)}
                        placeholder="Min. 8 characters"
                        className="pr-9"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Confirm Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        type={showConfirm ? "text" : "password"}
                        value={form.confirmPassword}
                        onChange={(e) => update("confirmPassword", e.target.value)}
                        placeholder="Repeat password"
                        className="pr-9"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm(!showConfirm)}
                        className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                        tabIndex={-1}
                      >
                        {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </fieldset>

            <Button
              type="submit"
              disabled={loading}
              className="w-full"
              size="lg"
            >
              {loading ? "Submitting..." : "Submit Registration"}
            </Button>

            <p className="text-xs text-gray-400 text-center">
              Your profile will be visible in the directory only after school verification.
            </p>
          </form>
        </div>
      </div>
    </main>
  );
}
