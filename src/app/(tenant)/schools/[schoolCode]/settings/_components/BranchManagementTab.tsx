"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { BranchData } from "./SettingsTabs";

interface BranchManagementTabProps {
  branches: BranchData[];
}

interface BranchFormData {
  name: string;
  code: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  principalName: string;
  isMainBranch: boolean;
}

const emptyForm: BranchFormData = {
  name: "",
  code: "",
  address: "",
  city: "",
  phone: "",
  email: "",
  principalName: "",
  isMainBranch: false,
};

export function BranchManagementTab({ branches: initialBranches }: BranchManagementTabProps) {
  const [branches, setBranches] = useState(initialBranches);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BranchFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function handleChange(field: keyof BranchFormData, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setMessage(null);
  }

  function startEdit(branch: BranchData) {
    setEditingId(branch.id);
    setForm({
      name: branch.name,
      code: branch.code,
      address: branch.address ?? "",
      city: branch.city ?? "",
      phone: branch.phone ?? "",
      email: branch.email ?? "",
      principalName: branch.principalName ?? "",
      isMainBranch: branch.isMainBranch,
    });
    setShowForm(false);
    setMessage(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  function startCreate() {
    setShowForm(true);
    setEditingId(null);
    setForm(emptyForm);
    setMessage(null);
  }

  async function handleCreate() {
    if (!form.name.trim() || !form.code.trim()) return;

    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/v1/settings/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          code: form.code,
          address: form.address || null,
          city: form.city || null,
          phone: form.phone || null,
          email: form.email || null,
          principalName: form.principalName || null,
          isMainBranch: form.isMainBranch,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create branch");
      }

      const data = await res.json();
      setBranches((prev) => [...prev, data.branch]);
      setForm(emptyForm);
      setShowForm(false);
      setMessage({ type: "success", text: "Branch created successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create branch.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate() {
    if (!editingId || !form.name.trim() || !form.code.trim()) return;

    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch(`/api/v1/settings/branches/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          code: form.code,
          address: form.address || null,
          city: form.city || null,
          phone: form.phone || null,
          email: form.email || null,
          principalName: form.principalName || null,
          isMainBranch: form.isMainBranch,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update branch");
      }

      const data = await res.json();
      setBranches((prev) =>
        prev.map((b) => (b.id === editingId ? data.branch : b))
      );
      setEditingId(null);
      setForm(emptyForm);
      setMessage({ type: "success", text: "Branch updated successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update branch.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(branchId: string) {
    const branch = branches.find((b) => b.id === branchId);
    if (!branch) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete branch "${branch.name}" (${branch.code})? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeleting(branchId);
    setMessage(null);

    try {
      const res = await fetch(`/api/v1/settings/branches/${branchId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete branch");
      }

      setBranches((prev) => prev.filter((b) => b.id !== branchId));
      if (editingId === branchId) {
        setEditingId(null);
        setForm(emptyForm);
      }
      setMessage({ type: "success", text: "Branch deleted successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete branch.",
      });
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Branch Management</CardTitle>
            <CardDescription>
              Manage all branches of your school. Each branch can have its own classes, students, and staff.
            </CardDescription>
          </div>
          {!showForm && !editingId && (
            <Button variant="outline" size="sm" onClick={startCreate}>
              Add Branch
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {message && (
            <div
              className={`text-sm px-3 py-2 rounded ${
                message.type === "success"
                  ? "bg-green-50 text-green-700 border border-green-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {message.text}
            </div>
          )}

          {/* Create / Edit Form */}
          {(showForm || editingId) && (
            <div className="border rounded-lg p-4 space-y-4 bg-gray-50">
              <h3 className="text-sm font-semibold">
                {editingId ? "Edit Branch" : "New Branch"}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="branchName">Branch Name *</Label>
                  <Input
                    id="branchName"
                    value={form.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    placeholder="City Park Campus"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="branchCode">Branch Code *</Label>
                  <Input
                    id="branchCode"
                    value={form.code}
                    onChange={(e) => handleChange("code", e.target.value)}
                    placeholder="CP"
                    maxLength={10}
                    className="uppercase"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="branchAddress">Address</Label>
                  <Input
                    id="branchAddress"
                    value={form.address}
                    onChange={(e) => handleChange("address", e.target.value)}
                    placeholder="Branch address"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="branchCity">City</Label>
                  <Input
                    id="branchCity"
                    value={form.city}
                    onChange={(e) => handleChange("city", e.target.value)}
                    placeholder="City"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="branchPhone">Phone</Label>
                  <Input
                    id="branchPhone"
                    value={form.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    placeholder="+91 11 2345 6789"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="branchEmail">Email</Label>
                  <Input
                    id="branchEmail"
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    placeholder="branch@school.edu.in"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="principalName">Principal Name</Label>
                  <Input
                    id="principalName"
                    value={form.principalName}
                    onChange={(e) => handleChange("principalName", e.target.value)}
                    placeholder="Dr. Sharma"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 text-sm cursor-pointer pb-2">
                    <input
                      type="checkbox"
                      checked={form.isMainBranch}
                      onChange={(e) => handleChange("isMainBranch", e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    Main Branch
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowForm(false);
                    cancelEdit();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={editingId ? handleUpdate : handleCreate}
                  disabled={saving || !form.name.trim() || !form.code.trim()}
                >
                  {saving ? "Saving..." : editingId ? "Update Branch" : "Create Branch"}
                </Button>
              </div>
            </div>
          )}

          {/* Branch list */}
          {branches.length === 0 ? (
            <p className="text-sm text-gray-400 py-4 text-center">
              No branches configured yet. Click &quot;Add Branch&quot; to create one.
            </p>
          ) : (
            <div className="divide-y">
              {branches.map((branch) => (
                <div
                  key={branch.id}
                  className={`py-4 first:pt-0 last:pb-0 ${
                    !branch.isActive ? "opacity-50" : ""
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{branch.name}</span>
                        <Badge variant="outline" className="font-mono text-xs">
                          {branch.code}
                        </Badge>
                        {branch.isMainBranch && (
                          <Badge variant="info">Main</Badge>
                        )}
                        {!branch.isActive && (
                          <Badge variant="warning">Inactive</Badge>
                        )}
                      </div>
                      {branch.address && (
                        <p className="text-xs text-gray-500">
                          {[branch.address, branch.city].filter(Boolean).join(", ")}
                        </p>
                      )}
                      {branch.principalName && (
                        <p className="text-xs text-gray-500">
                          Principal: {branch.principalName}
                        </p>
                      )}
                      <div className="flex gap-4 text-xs text-gray-400">
                        <span>{branch._count.students} students</span>
                        <span>{branch._count.staff} staff</span>
                        <span>{branch._count.classes} classes</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => startEdit(branch)}
                        disabled={editingId === branch.id}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={() => handleDelete(branch.id)}
                        disabled={deleting === branch.id}
                      >
                        {deleting === branch.id ? "Deleting..." : "Delete"}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
