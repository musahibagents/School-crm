"use client";

import { useState } from "react";
import { format } from "date-fns";

interface StaffData {
  id: string;
  userId: string;
  employeeCode: string;
  designation: string;
  department: string | null;
  qualification: string | null;
  specializations: string[];
  joiningDate: string;
  relievingDate: string | null;
  employmentType: string;
  baseSalary: number | string;
  salaryComponents: Record<string, number> | null;
  bankAccountNo: string | null;
  bankName: string | null;
  ifscCode: string | null;
  panNumber: string | null;
  mentorClassId: string | null;
  user: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    uniqueId: string;
    role: string;
    isActive: boolean;
    dateOfBirth: string | null;
    photoUrl: string | null;
    gender: string | null;
    address: string | null;
    city: string | null;
  };
  subjectAssignments: Array<{
    id: string;
    subject: {
      id: string;
      name: string;
      code: string;
      class: { id: string; name: string };
    };
  }>;
  mentorClass: {
    id: string;
    name: string;
    numericGrade: number;
    sections: Array<{ id: string; name: string }>;
  } | null;
}

interface StaffProfileViewProps {
  staff: StaffData;
  schoolCode: string;
}

const DESIGNATIONS = [
  { value: "PRINCIPAL", label: "Principal" },
  { value: "VICE_PRINCIPAL", label: "Vice Principal" },
  { value: "HOD", label: "Head of Department" },
  { value: "PROFESSOR", label: "Professor / Teacher" },
  { value: "SUPPORT_STAFF", label: "Support Staff" },
];

const EMPLOYMENT_TYPES = [
  { value: "FULL_TIME", label: "Full Time" },
  { value: "PART_TIME", label: "Part Time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "VISITING", label: "Visiting" },
];

function getDesignationLabel(value: string) {
  return DESIGNATIONS.find((d) => d.value === value)?.label ?? value;
}

function getEmploymentLabel(value: string) {
  return EMPLOYMENT_TYPES.find((t) => t.value === value)?.label ?? value;
}

export default function StaffProfileView({
  staff,
  schoolCode,
}: StaffProfileViewProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [data, setData] = useState(staff);

  // Edit form state
  const [form, setForm] = useState({
    name: staff.user.name,
    email: staff.user.email ?? "",
    phone: staff.user.phone ?? "",
    designation: staff.designation,
    department: staff.department ?? "",
    qualification: staff.qualification ?? "",
    specializations: staff.specializations.join(", "),
    employmentType: staff.employmentType,
    baseSalary: String(staff.baseSalary),
    bankAccountNo: staff.bankAccountNo ?? "",
    bankName: staff.bankName ?? "",
    ifscCode: staff.ifscCode ?? "",
    panNumber: staff.panNumber ?? "",
  });

  function update(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleCancel() {
    setEditing(false);
    setError("");
    setSuccess("");
    setForm({
      name: data.user.name,
      email: data.user.email ?? "",
      phone: data.user.phone ?? "",
      designation: data.designation,
      department: data.department ?? "",
      qualification: data.qualification ?? "",
      specializations: data.specializations.join(", "),
      employmentType: data.employmentType,
      baseSalary: String(data.baseSalary),
      bankAccountNo: data.bankAccountNo ?? "",
      bankName: data.bankName ?? "",
      ifscCode: data.ifscCode ?? "",
      panNumber: data.panNumber ?? "",
    });
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setSuccess("");

    const payload: Record<string, unknown> = {
      name: form.name,
      email: form.email || null,
      phone: form.phone || undefined,
      designation: form.designation,
      department: form.department || null,
      qualification: form.qualification || null,
      specializations: form.specializations
        ? form.specializations.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
      employmentType: form.employmentType,
      baseSalary: parseFloat(form.baseSalary) || 0,
      bankAccountNo: form.bankAccountNo || null,
      bankName: form.bankName || null,
      ifscCode: form.ifscCode || null,
      panNumber: form.panNumber || null,
    };

    try {
      const res = await fetch(`/api/v1/staff/${data.user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSuccess("Staff profile updated successfully");
        // Re-fetch to get fresh data
        const freshRes = await fetch(`/api/v1/staff/${data.user.id}`);
        if (freshRes.ok) {
          const freshData = await freshRes.json();
          setData(freshData.staff);
        }
        setEditing(false);
      } else {
        const d = await res.json();
        setError(d.error?.fieldErrors ? "Validation error: check your inputs" : (d.error ?? "Failed to update"));
      }
    } catch {
      setError("Network error — please try again");
    }

    setSaving(false);
  }

  const inputClass =
    "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";
  const labelClass = "block text-xs font-medium text-gray-500 mb-1";
  const valueClass = "text-sm text-gray-900";
  const readOnlyClass =
    "w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-500 cursor-not-allowed";

  const salaryComponents = data.salaryComponents as Record<string, number> | null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xl">
            {data.user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{data.user.name}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="bg-indigo-50 text-indigo-700 text-xs px-2 py-0.5 rounded-full font-medium">
                {getDesignationLabel(data.designation)}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  data.user.isActive
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-600"
                }`}
              >
                {data.user.isActive ? "Active" : "Inactive"}
              </span>
              <span className="text-xs text-gray-400 font-mono">
                {data.user.uniqueId}
              </span>
            </div>
          </div>
        </div>
        <div>
          {!editing ? (
            <button
              onClick={() => setEditing(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Edit Profile
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={handleCancel}
                disabled={saving}
                className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* Personal Information */}
      <section className="bg-white border rounded-xl p-6">
        <h2 className="font-semibold text-foreground border-b pb-2 mb-4">
          Personal Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {editing ? (
            <>
              <div>
                <label className={labelClass}>Full Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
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
                <label className={labelClass}>Phone</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => update("phone", e.target.value)}
                  maxLength={10}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Unique ID (read-only)</label>
                <input
                  type="text"
                  value={data.user.uniqueId}
                  disabled
                  className={readOnlyClass}
                />
              </div>
              <div>
                <label className={labelClass}>Employee Code (read-only)</label>
                <input
                  type="text"
                  value={data.employeeCode}
                  disabled
                  className={readOnlyClass}
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <p className={labelClass}>Full Name</p>
                <p className={valueClass}>{data.user.name}</p>
              </div>
              <div>
                <p className={labelClass}>Email</p>
                <p className={valueClass}>{data.user.email ?? "Not provided"}</p>
              </div>
              <div>
                <p className={labelClass}>Phone</p>
                <p className={valueClass}>{data.user.phone ?? "Not provided"}</p>
              </div>
              <div>
                <p className={labelClass}>Unique ID</p>
                <p className={`${valueClass} font-mono`}>{data.user.uniqueId}</p>
              </div>
              <div>
                <p className={labelClass}>Employee Code</p>
                <p className={`${valueClass} font-mono`}>{data.employeeCode}</p>
              </div>
              {data.user.dateOfBirth && (
                <div>
                  <p className={labelClass}>Date of Birth</p>
                  <p className={valueClass}>
                    {format(new Date(data.user.dateOfBirth), "d MMM yyyy")}
                  </p>
                </div>
              )}
              {data.user.gender && (
                <div>
                  <p className={labelClass}>Gender</p>
                  <p className={valueClass}>{data.user.gender}</p>
                </div>
              )}
              {data.user.address && (
                <div className="md:col-span-2">
                  <p className={labelClass}>Address</p>
                  <p className={valueClass}>
                    {data.user.address}
                    {data.user.city ? `, ${data.user.city}` : ""}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Professional Information */}
      <section className="bg-white border rounded-xl p-6">
        <h2 className="font-semibold text-foreground border-b pb-2 mb-4">
          Professional Details
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {editing ? (
            <>
              <div>
                <label className={labelClass}>Designation</label>
                <select
                  value={form.designation}
                  onChange={(e) => update("designation", e.target.value)}
                  className={inputClass}
                >
                  {DESIGNATIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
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
                <label className={labelClass}>Qualification</label>
                <input
                  type="text"
                  value={form.qualification}
                  onChange={(e) => update("qualification", e.target.value)}
                  placeholder="B.Ed, M.Sc, etc."
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>
                  Specializations (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.specializations}
                  onChange={(e) => update("specializations", e.target.value)}
                  placeholder="Mathematics, Physics, Computer Science"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Employment Type</label>
                <select
                  value={form.employmentType}
                  onChange={(e) => update("employmentType", e.target.value)}
                  className={inputClass}
                >
                  {EMPLOYMENT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <p className={labelClass}>Designation</p>
                <p className={valueClass}>
                  {getDesignationLabel(data.designation)}
                </p>
              </div>
              <div>
                <p className={labelClass}>Department</p>
                <p className={valueClass}>{data.department ?? "Not assigned"}</p>
              </div>
              <div>
                <p className={labelClass}>Qualification</p>
                <p className={valueClass}>
                  {data.qualification ?? "Not provided"}
                </p>
              </div>
              <div>
                <p className={labelClass}>Specializations</p>
                <div className="flex flex-wrap gap-1">
                  {data.specializations.length > 0 ? (
                    data.specializations.map((s, i) => (
                      <span
                        key={i}
                        className="bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded-full"
                      >
                        {s}
                      </span>
                    ))
                  ) : (
                    <p className="text-sm text-gray-400">None listed</p>
                  )}
                </div>
              </div>
              <div>
                <p className={labelClass}>Employment Type</p>
                <p className={valueClass}>
                  {getEmploymentLabel(data.employmentType)}
                </p>
              </div>
              <div>
                <p className={labelClass}>Joining Date</p>
                <p className={valueClass}>
                  {format(new Date(data.joiningDate), "d MMM yyyy")}
                </p>
              </div>
              {data.relievingDate && (
                <div>
                  <p className={labelClass}>Relieving Date</p>
                  <p className={`${valueClass} text-red-600`}>
                    {format(new Date(data.relievingDate), "d MMM yyyy")}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Financial Information */}
      <section className="bg-white border rounded-xl p-6">
        <h2 className="font-semibold text-foreground border-b pb-2 mb-4">
          Salary &amp; Banking
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {editing ? (
            <>
              <div>
                <label className={labelClass}>Base Salary (per month)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={form.baseSalary}
                  onChange={(e) => update("baseSalary", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Bank Account Number</label>
                <input
                  type="text"
                  value={form.bankAccountNo}
                  onChange={(e) => update("bankAccountNo", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Bank Name</label>
                <input
                  type="text"
                  value={form.bankName}
                  onChange={(e) => update("bankName", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>IFSC Code</label>
                <input
                  type="text"
                  value={form.ifscCode}
                  onChange={(e) => update("ifscCode", e.target.value.toUpperCase())}
                  maxLength={11}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>PAN Number</label>
                <input
                  type="text"
                  value={form.panNumber}
                  onChange={(e) => update("panNumber", e.target.value.toUpperCase())}
                  maxLength={10}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <p className={labelClass}>Base Salary</p>
                <p className={valueClass}>
                  {Number(data.baseSalary).toLocaleString("en-IN", {
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0,
                  })}{" "}
                  / month
                </p>
              </div>
              {salaryComponents && Object.keys(salaryComponents).length > 0 && (
                <div>
                  <p className={labelClass}>Salary Components</p>
                  <div className="space-y-0.5">
                    {Object.entries(salaryComponents).map(([key, val]) => (
                      <p key={key} className="text-sm text-gray-700">
                        <span className="capitalize">{key}</span>:{" "}
                        {Number(val).toLocaleString("en-IN", {
                          style: "currency",
                          currency: "INR",
                          maximumFractionDigits: 0,
                        })}
                      </p>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className={labelClass}>Bank Account</p>
                <p className={`${valueClass} font-mono`}>
                  {data.bankAccountNo ?? "Not provided"}
                </p>
              </div>
              <div>
                <p className={labelClass}>Bank Name</p>
                <p className={valueClass}>{data.bankName ?? "Not provided"}</p>
              </div>
              <div>
                <p className={labelClass}>IFSC Code</p>
                <p className={`${valueClass} font-mono`}>
                  {data.ifscCode ?? "Not provided"}
                </p>
              </div>
              <div>
                <p className={labelClass}>PAN Number</p>
                <p className={`${valueClass} font-mono`}>
                  {data.panNumber ?? "Not provided"}
                </p>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Assignments */}
      <section className="bg-white border rounded-xl p-6">
        <h2 className="font-semibold text-foreground border-b pb-2 mb-4">
          Assignments
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <p className={labelClass}>Mentor Class</p>
            {data.mentorClass ? (
              <div className="mt-1">
                <span className="bg-purple-50 text-purple-700 text-sm px-3 py-1 rounded-full font-medium">
                  {data.mentorClass.name}
                </span>
                {data.mentorClass.sections.length > 0 && (
                  <span className="text-xs text-gray-400 ml-2">
                    Sections:{" "}
                    {data.mentorClass.sections.map((s) => s.name).join(", ")}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-400 mt-1">
                Not assigned as class mentor
              </p>
            )}
          </div>
          <div>
            <p className={labelClass}>Subject Assignments</p>
            {data.subjectAssignments.length > 0 ? (
              <div className="mt-1 space-y-1">
                {data.subjectAssignments.map((sa) => (
                  <div
                    key={sa.id}
                    className="flex items-center gap-2 text-sm text-gray-700"
                  >
                    <span className="bg-blue-50 text-blue-700 text-xs px-2 py-0.5 rounded font-medium">
                      {sa.subject.code}
                    </span>
                    <span>{sa.subject.name}</span>
                    <span className="text-gray-400">
                      ({sa.subject.class.name})
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 mt-1">
                No subjects assigned yet
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
