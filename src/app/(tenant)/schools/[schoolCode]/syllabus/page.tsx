"use client";

import { useEffect, useState } from "react";

interface Subject { id: string; name: string; code: string; class: { id: string; name: string } }
interface SyllabusItem {
  id: string;
  unit: number;
  title: string;
  description: string | null;
  estimatedHours: number | null;
  isCompleted: boolean;
  completedAt: string | null;
  order: number;
}

export default function SyllabusPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [items, setItems] = useState<SyllabusItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ unit: 1, title: "", description: "", estimatedHours: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/v1/academics/subjects")
      .then((r) => r.json())
      .then((d: { subjects: Subject[] }) => setSubjects(d.subjects))
      .catch(() => {});
  }, []);

  async function fetchSyllabus(subjectId: string) {
    if (!subjectId) { setItems([]); return; }
    setLoading(true);
    const res = await fetch(`/api/v1/syllabus?subjectId=${subjectId}`);
    if (res.ok) {
      const d = await res.json() as { items: SyllabusItem[] };
      setItems(d.items);
    }
    setLoading(false);
  }

  useEffect(() => { void fetchSyllabus(selectedSubjectId); }, [selectedSubjectId]);

  function openAdd() {
    const maxUnit = items.length > 0 ? Math.max(...items.map((i) => i.unit)) + 1 : 1;
    setForm({ unit: maxUnit, title: "", description: "", estimatedHours: "" });
    setEditingId(null);
    setError("");
    setShowModal(true);
  }

  function openEdit(item: SyllabusItem) {
    setForm({ unit: item.unit, title: item.title, description: item.description ?? "", estimatedHours: item.estimatedHours?.toString() ?? "" });
    setEditingId(item.id);
    setError("");
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      subjectId: selectedSubjectId,
      unit: form.unit,
      title: form.title,
      description: form.description || undefined,
      estimatedHours: form.estimatedHours ? Number(form.estimatedHours) : undefined,
    };
    const url = editingId ? `/api/v1/syllabus?id=${editingId}` : "/api/v1/syllabus";
    const method = editingId ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (res.ok) {
      setShowModal(false);
      await fetchSyllabus(selectedSubjectId);
    } else {
      const d = await res.json() as { error?: string };
      setError(d.error ?? "Failed to save");
    }
    setSaving(false);
  }

  async function toggleComplete(item: SyllabusItem) {
    await fetch(`/api/v1/syllabus?id=${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCompleted: !item.isCompleted }),
    });
    await fetchSyllabus(selectedSubjectId);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this syllabus item?")) return;
    await fetch(`/api/v1/syllabus?id=${id}`, { method: "DELETE" });
    await fetchSyllabus(selectedSubjectId);
  }

  const completedCount = items.filter((i) => i.isCompleted).length;
  const progressPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Syllabus Tracker</h1>
          <p className="text-sm text-gray-500 mt-1">Track syllabus completion by subject</p>
        </div>
        {selectedSubjectId && (
          <button onClick={openAdd} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">+ Add Topic</button>
        )}
      </div>

      {/* Subject selector */}
      <div className="bg-white border rounded-xl p-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">Select Subject</label>
        <select
          value={selectedSubjectId}
          onChange={(e) => setSelectedSubjectId(e.target.value)}
          className="w-full max-w-md border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Choose a subject...</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.class.name} - {s.name} ({s.code})</option>)}
        </select>
      </div>

      {selectedSubjectId && !loading && items.length > 0 && (
        <div className="bg-white border rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-gray-700">Progress</p>
            <p className="text-sm text-gray-500">{completedCount}/{items.length} topics ({progressPct}%)</p>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div className="bg-green-500 h-3 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      )}

      {!selectedSubjectId ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">Select a subject to view syllabus</p>
        </div>
      ) : loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="bg-white border rounded-xl p-4 animate-pulse h-16" />)}</div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">No syllabus items yet</p>
          <p className="text-sm mt-1">Add topics to track completion</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className={`bg-white border rounded-xl p-4 flex items-start gap-3 transition-colors ${item.isCompleted ? "bg-green-50 border-green-200" : ""}`}>
              <button onClick={() => toggleComplete(item)} className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${item.isCompleted ? "bg-green-500 border-green-500 text-white" : "border-gray-300 hover:border-green-400"}`}>
                {item.isCompleted && <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded">Unit {item.unit}</span>
                  <h3 className={`font-medium text-foreground ${item.isCompleted ? "line-through text-gray-500" : ""}`}>{item.title}</h3>
                </div>
                {item.description && <p className="text-sm text-gray-500 mt-1">{item.description}</p>}
                {item.estimatedHours && <p className="text-xs text-gray-400 mt-1">{item.estimatedHours}h estimated</p>}
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => openEdit(item)} className="text-sm text-blue-600 hover:text-blue-800">Edit</button>
                <button onClick={() => handleDelete(item.id)} className="text-sm text-red-500 hover:text-red-700">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <h2 className="text-lg font-semibold mb-4">{editingId ? "Edit Topic" : "Add Topic"}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Unit # *</label>
                  <input type="number" required min={1} value={form.unit} onChange={(e) => setForm({ ...form, unit: Number(e.target.value) })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Est. Hours</label>
                  <input type="number" min={1} value={form.estimatedHours} onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. Quadratic Equations" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">{saving ? "Saving..." : editingId ? "Update" : "Add"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
