"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TenantData {
  id: string;
  name: string;
  slug: string;
  schoolCode: string;
  subscriptionTier: string;
  subscriptionStatus: string;
  maxStudents: number;
  isActive: boolean;
  subscriptionExpiresAt: string;
}

export default function EditTenantForm({ tenant }: { tenant: TenantData }) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    name: tenant.name,
    subscriptionTier: tenant.subscriptionTier,
    subscriptionStatus: tenant.subscriptionStatus,
    maxStudents: tenant.maxStudents,
    isActive: tenant.isActive,
    subscriptionExpiresAt: tenant.subscriptionExpiresAt,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        subscriptionTier: form.subscriptionTier,
        subscriptionStatus: form.subscriptionStatus,
        maxStudents: form.maxStudents,
        isActive: form.isActive,
      };
      if (form.subscriptionExpiresAt) {
        payload.subscriptionExpiresAt = new Date(
          form.subscriptionExpiresAt
        ).toISOString();
      }

      const res = await fetch(`/api/v1/admin/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(
          typeof data.error === "string" ? data.error : JSON.stringify(data.error)
        );
        return;
      }

      setSuccess(true);
      setTimeout(() => router.push(`/admin/tenants/${tenant.id}`), 1200);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      {/* Read-only Identifiers */}
      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Read-only Identifiers
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-muted-foreground">School Code</Label>
              <Input
                value={tenant.schoolCode}
                disabled
                className="font-mono bg-muted cursor-not-allowed"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-muted-foreground">Slug</Label>
              <Input
                value={tenant.slug}
                disabled
                className="font-mono bg-muted cursor-not-allowed"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Editable Fields */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">School Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">
              School Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              required
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, name: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Subscription Tier</Label>
              <Select
                value={form.subscriptionTier}
                onValueChange={(value) =>
                  setForm((prev) => ({ ...prev, subscriptionTier: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BASIC">Basic</SelectItem>
                  <SelectItem value="STANDARD">Standard</SelectItem>
                  <SelectItem value="PREMIUM">Premium</SelectItem>
                  <SelectItem value="ENTERPRISE">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Subscription Status</Label>
              <Select
                value={form.subscriptionStatus}
                onValueChange={(value) =>
                  setForm((prev) => ({
                    ...prev,
                    subscriptionStatus: value,
                    isActive: value === "ACTIVE",
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TRIAL">Trial</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="PAST_DUE">Past Due</SelectItem>
                  <SelectItem value="SUSPENDED">Suspended</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="maxStudents">Max Students</Label>
              <Input
                id="maxStudents"
                type="number"
                min={1}
                value={form.maxStudents}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    maxStudents: parseInt(e.target.value, 10) || 2000,
                  }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="expiresAt">Subscription Expires At</Label>
              <Input
                id="expiresAt"
                type="date"
                value={form.subscriptionExpiresAt}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    subscriptionExpiresAt: e.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <input
              type="checkbox"
              id="isActive"
              checked={form.isActive}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, isActive: e.target.checked }))
              }
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
            <Label htmlFor="isActive" className="cursor-pointer">
              School is active
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Messages */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-destructive">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-700">
          Changes saved successfully. Redirecting...
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-3">
        <Button variant="outline" asChild>
          <Link href={`/admin/tenants/${tenant.id}`}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
