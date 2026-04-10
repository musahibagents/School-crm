"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";

interface Certificate {
  id: string;
  type: string;
  title: string;
  fileUrl: string | null;
  issuedDate: string;
  createdAt: string;
  student: { id: string; name: string; admissionNumber: string; class: { name: string } };
}

const CERT_TYPES = [
  { id: "BONAFIDE", label: "Bonafide" },
  { id: "TRANSFER", label: "Transfer" },
  { id: "CHARACTER", label: "Character" },
  { id: "SPORTS", label: "Sports" },
  { id: "ACHIEVEMENT", label: "Achievement" },
  { id: "PARTICIPATION", label: "Participation" },
  { id: "OTHER", label: "Other" },
];

const CERT_COLORS: Record<string, string> = {
  BONAFIDE: "bg-blue-100 text-blue-700",
  TRANSFER: "bg-orange-100 text-orange-700",
  CHARACTER: "bg-green-100 text-green-700",
  SPORTS: "bg-purple-100 text-purple-700",
  ACHIEVEMENT: "bg-yellow-100 text-yellow-700",
  PARTICIPATION: "bg-pink-100 text-pink-700",
  OTHER: "bg-gray-100 text-gray-600",
};

interface FormData {
  studentId: string;
  type: string;
  title: string;
  issuedDate: string;
}

export default function CertificatesPage() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<FormData>({ studentId: "", type: "BONAFIDE", title: "", issuedDate: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [filterType, setFilterType] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [studentResults, setStudentResults] = useState<Array<{ id: string; name: string; admissionNumber: string }>>([]);

  async function fetchCertificates() {
    setLoading(true);
    const params = new URLSearchParams();
    if (filterType) params.set("type", filterType);
    const res = await fetch(`/api/v1/certificates?${params.toString()}`);
    if (res.ok) {
      const d = await res.json() as { certificates: Certificate[] };
      setCertificates(d.certificates);
    }
    setLoading(false);
  }

  useEffect(() => { void fetchCertificates(); }, [filterType]);

  async function searchStudents(query: string) {
    setStudentSearch(query);
    if (query.length < 2) { setStudentResults([]); return; }
    const res = await fetch(`/api/v1/students?search=${encodeURIComponent(query)}&limit=10`);
    if (res.ok) {
      const d = await res.json() as { students: Array<{ id: string; name: string; admissionNumber: string }> };
      setStudentResults(d.students);
    }
  }

  function openAdd() {
    setForm({ studentId: "", type: "BONAFIDE", title: "", issuedDate: format(new Date(), "yyyy-MM-dd") });
    setStudentSearch("");
    setStudentResults([]);
    setError("");
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.studentId) { setError("Please select a student"); return; }
    setSaving(true);
    setError("");
    const res = await fetch("/api/v1/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowModal(false);
      await fetchCertificates();
    } else {
      const d = await res.json() as { error?: string };
      setError(d.error ?? "Failed to issue certificate");
    }
    setSaving(false);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this certificate record?")) return;
    await fetch(`/api/v1/certificates?id=${id}`, { method: "DELETE" });
    await fetchCertificates();
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Certificates</h1>
          <p className="text-sm text-gray-500 mt-1">Issue and manage student certificates</p>
        </div>
        <button onClick={openAdd} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">+ Issue Certificate</button>
      </div>

      <div className="flex gap-3">
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All Types</option>
          {CERT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="bg-white border rounded-xl p-4 animate-pulse h-16" />)}</div>
      ) : certificates.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">No certificates issued yet</p>
        </div>
      ) : (
        <div className="bg-white border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Student</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Certificate</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Issued Date</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {certificates.map((cert) => (
                <tr key={cert.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{cert.student.name}</p>
                    <p className="text-xs text-gray-500">{cert.student.admissionNumber} &middot; {cert.student.class.name}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-900">{cert.title}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${CERT_COLORS[cert.type] ?? "bg-gray-100 text-gray-600"}`}>{cert.type}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{format(new Date(cert.issuedDate), "d MMM yyyy")}</td>
                  <td className="px-4 py-3 text-right">
                    {cert.fileUrl && <a href={cert.fileUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 font-medium mr-3">Download</a>}
                    <button onClick={() => handleDelete(cert.id)} className="text-red-500 hover:text-red-700 font-medium">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Issue Certificate Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <h2 className="text-lg font-semibold mb-4">Issue Certificate</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Search Student *</label>
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => searchStudents(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Type student name or admission number..."
                />
                {studentResults.length > 0 && (
                  <div className="mt-1 border border-gray-200 rounded-lg max-h-40 overflow-y-auto bg-white shadow-sm">
                    {studentResults.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => { setForm({ ...form, studentId: s.id }); setStudentSearch(s.name); setStudentResults([]); }}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-blue-50 ${form.studentId === s.id ? "bg-blue-50 font-medium" : ""}`}
                      >
                        {s.name} <span className="text-gray-400">({s.admissionNumber})</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, title: CERT_TYPES.find((t) => t.id === e.target.value)?.label + " Certificate" })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {CERT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Issued Date *</label>
                  <input type="date" required value={form.issuedDate} onChange={(e) => setForm({ ...form, issuedDate: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. Bonafide Certificate" />
              </div>

              {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">{saving ? "Issuing..." : "Issue Certificate"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
