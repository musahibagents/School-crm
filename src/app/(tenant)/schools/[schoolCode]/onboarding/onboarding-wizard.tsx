"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Calendar, BookOpen, CheckCircle2, ChevronRight, ChevronLeft, Plus, X } from "lucide-react";

interface InitialData {
  schoolName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

interface ClassEntry {
  name: string;
  sections: string[];
}

const STEPS = [
  { id: 1, label: "School Profile", icon: Building2 },
  { id: 2, label: "Academic Year", icon: Calendar },
  { id: 3, label: "Classes", icon: BookOpen },
  { id: 4, label: "Complete", icon: CheckCircle2 },
];

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu & Kashmir", "Ladakh",
];

const DEFAULT_CLASSES: ClassEntry[] = [
  { name: "1", sections: ["A"] },
  { name: "2", sections: ["A"] },
  { name: "3", sections: ["A"] },
  { name: "4", sections: ["A"] },
  { name: "5", sections: ["A"] },
  { name: "6", sections: ["A"] },
  { name: "7", sections: ["A"] },
  { name: "8", sections: ["A"] },
  { name: "9", sections: ["A"] },
  { name: "10", sections: ["A"] },
];

export function OnboardingWizard({
  schoolCode,
  initialData,
}: {
  schoolCode: string;
  initialData: InitialData;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Step 1: School Profile
  const [profile, setProfile] = useState(initialData);

  // Step 2: Academic Year
  const [yearName, setYearName] = useState("2025-2026");
  const [startDate, setStartDate] = useState("2025-04-01");
  const [endDate, setEndDate] = useState("2026-03-31");
  const [board, setBoard] = useState("CBSE");

  // Step 3: Classes
  const [classes, setClasses] = useState<ClassEntry[]>(DEFAULT_CLASSES);

  async function saveStep(stepName: string, data: Record<string, unknown>) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/v1/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: stepName, ...data }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          typeof err.error === "string" ? err.error : "Failed to save. Please try again."
        );
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function handleNext() {
    if (step === 1) {
      if (!profile.schoolName.trim()) { setError("School name is required"); return; }
      if (!profile.phone.trim()) { setError("Phone number is required"); return; }
      if (!profile.email.trim()) { setError("Email is required"); return; }
      if (!profile.address.trim()) { setError("Address is required"); return; }
      if (!profile.city.trim()) { setError("City is required"); return; }
      if (!profile.state.trim()) { setError("State is required"); return; }
      if (!profile.pincode.trim() || profile.pincode.length !== 6) { setError("Valid 6-digit pincode is required"); return; }
      const ok = await saveStep("school-profile", {
        schoolName: profile.schoolName,
        phone: profile.phone,
        email: profile.email,
        address: profile.address,
        city: profile.city,
        state: profile.state,
        pincode: profile.pincode,
      });
      if (ok) setStep(2);
    } else if (step === 2) {
      if (!yearName || !startDate || !endDate) {
        setError("All academic year fields are required");
        return;
      }
      const ok = await saveStep("academic-year", {
        academicYearName: yearName,
        startDate,
        endDate,
        board,
      });
      if (ok) setStep(3);
    } else if (step === 3) {
      const validClasses = classes.filter((c) => c.name.trim() && c.sections.length > 0);
      if (validClasses.length === 0) {
        setError("Add at least one class with a section");
        return;
      }
      const ok = await saveStep("classes", { classes: validClasses });
      if (ok) setStep(4);
    } else if (step === 4) {
      const ok = await saveStep("complete", {});
      if (ok) {
        router.push(`/schools/${schoolCode}/dashboard`);
        router.refresh();
      }
    }
  }

  function addClass() {
    const nextNum = classes.length > 0
      ? String(Math.max(...classes.map((c) => parseInt(c.name) || 0)) + 1)
      : "1";
    setClasses([...classes, { name: nextNum, sections: ["A"] }]);
  }

  function removeClass(idx: number) {
    setClasses(classes.filter((_, i) => i !== idx));
  }

  function addSection(classIdx: number) {
    const cls = classes[classIdx];
    const nextSection = String.fromCharCode(65 + cls.sections.length); // A, B, C...
    const updated = [...classes];
    updated[classIdx] = { ...cls, sections: [...cls.sections, nextSection] };
    setClasses(updated);
  }

  function updateSection(classIdx: number, secIdx: number, value: string) {
    const updated = [...classes];
    const newSections = [...updated[classIdx].sections];
    newSections[secIdx] = value;
    updated[classIdx] = { ...updated[classIdx], sections: newSections };
    setClasses(updated);
  }

  function removeSection(classIdx: number, secIdx: number) {
    const updated = [...classes];
    updated[classIdx] = {
      ...updated[classIdx],
      sections: updated[classIdx].sections.filter((_, i) => i !== secIdx),
    };
    setClasses(updated);
  }

  const inputClass =
    "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent";

  return (
    <div className="w-full max-w-2xl">
      {/* Progress bar */}
      <div className="flex items-center justify-between mb-8 px-4">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isActive = step === s.id;
          const isDone = step > s.id;
          return (
            <div key={s.id} className="flex items-center">
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                    isDone
                      ? "bg-green-500 border-green-500 text-white"
                      : isActive
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "border-gray-300 text-gray-400"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <Icon className="h-5 w-5" />
                  )}
                </div>
                <span
                  className={`text-xs mt-1.5 font-medium ${
                    isActive ? "text-blue-600" : isDone ? "text-green-600" : "text-gray-400"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`w-12 sm:w-20 h-0.5 mx-2 mt-[-18px] ${
                    step > s.id ? "bg-green-500" : "bg-gray-200"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
        {/* Step 1: School Profile */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-foreground">School Profile</h2>
              <p className="text-sm text-gray-500 mt-1">
                Basic information about your school
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  School Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={profile.schoolName}
                  onChange={(e) => setProfile({ ...profile, schoolName: e.target.value })}
                  placeholder="Delhi Public School"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone <span className="text-red-500">*</span></label>
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email <span className="text-red-500">*</span></label>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  placeholder="admin@school.edu.in"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Address <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={profile.address}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  placeholder="Street address"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">City <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={profile.city}
                  onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                  placeholder="New Delhi"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">State <span className="text-red-500">*</span></label>
                <select
                  value={profile.state}
                  onChange={(e) => setProfile({ ...profile, state: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select state</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Pincode <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={profile.pincode}
                  onChange={(e) => setProfile({ ...profile, pincode: e.target.value })}
                  placeholder="110001"
                  maxLength={6}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Academic Year */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-foreground">Academic Year</h2>
              <p className="text-sm text-gray-500 mt-1">
                Set up your current academic session
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Academic Year Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={yearName}
                  onChange={(e) => setYearName(e.target.value)}
                  placeholder="2025-2026"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  End Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Board</label>
                <select
                  value={board}
                  onChange={(e) => setBoard(e.target.value)}
                  className={inputClass}
                >
                  <option value="CBSE">CBSE</option>
                  <option value="ICSE">ICSE</option>
                  <option value="STATE">State Board</option>
                  <option value="IB">IB</option>
                  <option value="IGCSE">IGCSE</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Classes & Sections */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-foreground">Classes & Sections</h2>
              <p className="text-sm text-gray-500 mt-1">
                Add the classes your school offers. You can add more later.
              </p>
            </div>

            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {classes.map((cls, ci) => (
                <div
                  key={ci}
                  className="flex items-start gap-3 bg-gray-50 rounded-xl p-3 border border-gray-100"
                >
                  <div className="w-20 shrink-0">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Class</label>
                    <input
                      type="text"
                      value={cls.name}
                      onChange={(e) => {
                        const updated = [...classes];
                        updated[ci] = { ...cls, name: e.target.value };
                        setClasses(updated);
                      }}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-sm text-center font-medium"
                    />
                  </div>

                  <div className="flex-1">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Sections</label>
                    <div className="flex flex-wrap gap-1.5">
                      {cls.sections.map((sec, si) => (
                        <span
                          key={si}
                          className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg px-1 py-1 text-xs font-medium"
                        >
                          <input
                            type="text"
                            value={sec}
                            onChange={(e) => updateSection(ci, si, e.target.value)}
                            className="w-12 bg-transparent text-center text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-400 rounded"
                          />
                          {cls.sections.length > 1 && (
                            <button
                              onClick={() => removeSection(ci, si)}
                              className="text-blue-400 hover:text-red-500"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </span>
                      ))}
                      <button
                        onClick={() => addSection(ci)}
                        className="inline-flex items-center gap-0.5 text-xs text-blue-600 hover:text-blue-800 font-medium px-2 py-1 rounded-lg border border-dashed border-blue-300 hover:bg-blue-50"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={() => removeClass(ci)}
                    className="mt-5 text-gray-400 hover:text-red-500"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={addClass}
              className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              <Plus className="h-4 w-4" />
              Add Class
            </button>
          </div>
        )}

        {/* Step 4: Complete */}
        {step === 4 && (
          <div className="text-center py-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-50 mx-auto mb-4">
              <CheckCircle2 className="h-8 w-8 text-green-500" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">You&apos;re All Set!</h2>
            <p className="text-sm text-gray-500 mb-2 max-w-md mx-auto">
              Your school is configured and ready to go. You can now start adding
              students, staff, and managing your school.
            </p>
            <p className="text-xs text-gray-400">
              You can always change these settings later from the Settings page.
            </p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
            {error}
          </div>
        )}

        {/* Navigation buttons */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-100">
          {step > 1 && step < 4 ? (
            <button
              onClick={() => { setStep(step - 1); setError(""); }}
              className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-800 font-medium"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          ) : (
            <div />
          )}

          <button
            onClick={handleNext}
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading
              ? "Saving..."
              : step === 4
              ? "Go to Dashboard"
              : "Continue"}
            {!loading && step < 4 && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
