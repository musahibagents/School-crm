"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";

interface HiringApp {
  id: string;
  applicantName: string;
  phone: string;
  email: string | null;
  qualification: string;
  specialization: string;
  experienceYears: number;
  resumeUrl: string | null;
  stage: string;
  interviewDate: string | null;
  interviewNotes: string | null;
  createdAt: string;
  branch: { id: string; name: string } | null;
}

const STAGES = [
  { id: "APPLIED", label: "Applied", color: "bg-gray-100 text-gray-700" },
  { id: "SHORTLISTED", label: "Shortlisted", color: "bg-blue-100 text-blue-700" },
  { id: "INTERVIEW_SCHEDULED", label: "Interview Scheduled", color: "bg-yellow-100 text-yellow-700" },
  { id: "INTERVIEW_DONE", label: "Interview Done", color: "bg-purple-100 text-purple-700" },
  { id: "OFFER_MADE", label: "Offer Made", color: "bg-orange-100 text-orange-700" },
  { id: "HIRED", label: "Hired", color: "bg-green-100 text-green-700" },
  { id: "REJECTED", label: "Rejected", color: "bg-red-100 text-red-700" },
];

const STAGE_COLORS: Record<string, string> = Object.fromEntries(STAGES.map((s) => [s.id, s.color]));
const STAGE_LABELS: Record<string, string> = Object.fromEntries(STAGES.map((s) => [s.id, s.label]));

interface FormData { applicantName: string; phone: string; email: string; qualification: string; specialization: string; experienceYears: number; branchId: string }
const DEFAULT_FORM: FormData = { applicantName: "", phone: "", email: "", qualification: "", specialization: "", experienceYears: 0, branchId: "" };

export default function HiringPage() {
  const [apps, setApps] = useState<HiringApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStage, setFilterStage] = useState("");
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<FormData>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function fetchApps() {
    setLoading(true);
    const params = new URLSearchParams();
    if (filterStage) params.set("stage", filterStage);
    if (search) params.set("search", search);
    const res = await fetch(`/api/v1/hiring?${params.toString()}`);
    if (res.ok) {
      const d = await res.json() as { applications: HiringApp[] };
      setApps(d.applications);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/v1/academics/branches").then(async (r) => {
      if (r.ok) {
        const d = await r.json() as { branches: Array<{ id: string; name: string }> };
        setBranches(d.branches);
      }
    });
  }, []);

  useEffect(() => { void fetchApps(); }, [filterStage]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/v1/hiring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowAddModal(false);
      setForm(DEFAULT_FORM);
      await fetchApps();
    } else {
      const d = await res.json() as { error?: string };
      setError(d.error ?? "Failed to save");
    }
    setSaving(false);
  }

  async function moveStage(id: string, stage: string) {
    await fetch(`/api/v1/hiring?id=${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    await fetchApps();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this application?")) return;
    await fetch(`/api/v1/hiring?id=${id}`, { method: "DELETE" });
    await fetchApps();
  }

  const stageCounts = STAGES.map((s) => ({ ...s, count: apps.filter((a) => a.stage === s.id).length }));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Hiring & Recruitment</h1>
          <p className="text-sm text-gray-500 mt-1">Track job applications and recruitment pipeline</p>
        </div>
        <button onClick={() => { setForm(DEFAULT_FORM); setError(""); setShowAddModal(true); }} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">+ Add Applicant</button>
      </div>

      {/* Stage summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {stageCounts.map((s) => (
          <button
            key={s.id}
            onClick={() => setFilterStage(filterStage === s.id ? "" : s.id)}
            className={`rounded-xl p-3 text-center border transition-colors ${filterStage === s.id ? "ring-2 ring-blue-500 border-blue-300" : "hover:bg-gray-50"}`}
          >
            <p className="text-2xl font-bold text-foreground">{s.count}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="flex gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void fetchApps(); }}
          placeholder="Search by name, email, or phone..."
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-72 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button onClick={() => fetchApps()} className="bg-gray-100 px-4 py-2 rounded-lg text-sm hover:bg-gray-200">Search</button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="bg-white border rounded-xl p-4 animate-pulse h-20" />)}</div>
      ) : apps.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">No applications found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {apps.map((app) => (
            <div key={app.id} className="bg-white border rounded-xl overflow-hidden">
              <div className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50" onClick={() => setExpandedId(expandedId === app.id ? null : app.id)}>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-foreground">{app.applicantName}</p>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STAGE_COLORS[app.stage] ?? ""}`}>{STAGE_LABELS[app.stage] ?? app.stage}</span>
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">{app.specialization} &middot; {app.qualification} &middot; {app.experienceYears}y exp</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400">{format(new Date(app.createdAt), "d MMM yyyy")}</span>
                  <svg className={`w-4 h-4 text-gray-400 transition-transform ${expandedId === app.id ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                </div>
              </div>
              {expandedId === app.id && (
                <div className="border-t p-4 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                    <div><p className="text-gray-500 text-xs">Phone</p><p className="font-medium">{app.phone}</p></div>
                    <div><p className="text-gray-500 text-xs">Email</p><p className="font-medium">{app.email ?? "-"}</p></div>
                    <div><p className="text-gray-500 text-xs">Branch</p><p className="font-medium">{app.branch?.name ?? "Any"}</p></div>
                    {app.interviewDate && <div><p className="text-gray-500 text-xs">Interview Date</p><p className="font-medium">{format(new Date(app.interviewDate), "d MMM yyyy")}</p></div>}
                  </div>
                  {app.interviewNotes && <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-700"><p className="text-xs text-gray-500 mb-1">Interview Notes</p>{app.interviewNotes}</div>}
                  {app.resumeUrl && <a href={app.resumeUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm text-blue-600 hover:text-blue-800">View Resume</a>}
                  <div className="flex gap-2 flex-wrap pt-2">
                    <p className="text-xs text-gray-500 mr-2 self-center">Move to:</p>
                    {STAGES.filter((s) => s.id !== app.stage).map((s) => (
                      <button key={s.id} onClick={() => moveStage(app.id, s.id)} className={`text-xs px-2 py-1 rounded-full font-medium ${s.color} hover:opacity-80`}>{s.label}</button>
                    ))}
                    <button onClick={() => handleDelete(app.id)} className="text-xs text-red-500 hover:text-red-700 ml-auto">Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Applicant Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-lg p-6">
            <h2 className="text-lg font-semibold mb-4">Add Applicant</h2>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                  <input type="text" required value={form.applicantName} onChange={(e) => setForm({ ...form, applicantName: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                  <input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Experience (years)</label>
                  <input type="number" min={0} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Qualification *</label>
                  <input type="text" required value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. M.Ed, B.Tech" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Specialization *</label>
                  <input type="text" required value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. Mathematics, English" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">Any branch</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">{saving ? "Saving..." : "Add Applicant"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
