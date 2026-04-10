"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  School,
  Mail,
  Phone,
  MapPin,
  Hash,
  Image,
  Save,
  CheckCircle2,
  AlertCircle,
  Lock,
} from "lucide-react";
import type { TenantData } from "./SettingsTabs";

interface SchoolProfileTabProps {
  tenant: TenantData;
}

export function SchoolProfileTab({ tenant }: SchoolProfileTabProps) {
  const [form, setForm] = useState({
    name: tenant.name,
    address: tenant.address ?? "",
    city: tenant.city ?? "",
    state: tenant.state ?? "",
    pincode: tenant.pincode ?? "",
    phone: tenant.phone ?? "",
    email: tenant.email ?? "",
    logo: tenant.logo ?? "",
    gstin: tenant.gstin ?? "",
  });

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function handleChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setMessage(null);
  }

  async function handleSave() {
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/v1/settings/school", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name || undefined,
          address: form.address || null,
          city: form.city || null,
          state: form.state || null,
          pincode: form.pincode || null,
          phone: form.phone || null,
          email: form.email || null,
          logo: form.logo || null,
          gstin: form.gstin || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save");
      }

      setMessage({ type: "success", text: "School profile updated successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save changes.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Read-only information */}
      <div className="bg-white rounded-lg border border-border shadow-sm">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Read-Only Information</h3>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            These fields are managed by the system and cannot be changed here.
          </p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <Label className="text-xs text-muted-foreground">School Code</Label>
              <p className="text-sm font-mono font-medium text-foreground mt-1">{tenant.schoolCode}</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">URL Slug</Label>
              <p className="text-sm font-mono font-medium text-foreground mt-1">{tenant.slug}</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Subscription</Label>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="secondary">{tenant.subscriptionTier}</Badge>
                <Badge
                  variant={
                    tenant.subscriptionStatus === "ACTIVE"
                      ? "success"
                      : tenant.subscriptionStatus === "TRIAL"
                      ? "info"
                      : "warning"
                  }
                >
                  {tenant.subscriptionStatus}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Editable profile */}
      <div className="bg-white rounded-lg border border-border shadow-sm">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-2">
            <School className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">School Profile</h3>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Basic information about your school.
          </p>
        </div>
        <div className="p-6 space-y-6">
          {/* Name & Contact */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center gap-1.5 text-sm text-foreground">
                <School className="h-3.5 w-3.5 text-muted-foreground" />
                School Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => handleChange("name", e.target.value)}
                placeholder="Delhi Public School"
                className="border border-border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-1.5 text-sm text-foreground">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => handleChange("email", e.target.value)}
                placeholder="admin@school.edu.in"
                className="border border-border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-1.5 text-sm text-foreground">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                Phone
              </Label>
              <Input
                id="phone"
                value={form.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
                placeholder="+91 11 2345 6789"
                className="border border-border rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="gstin" className="flex items-center gap-1.5 text-sm text-foreground">
                <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                GSTIN
              </Label>
              <Input
                id="gstin"
                value={form.gstin}
                onChange={(e) => handleChange("gstin", e.target.value)}
                placeholder="22AAAAA0000A1Z5"
                className="border border-border rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-border" />

          {/* Address section */}
          <div>
            <div className="flex items-center gap-1.5 mb-4">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">Address</span>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="address" className="text-sm text-foreground">Street Address</Label>
                <Input
                  id="address"
                  value={form.address}
                  onChange={(e) => handleChange("address", e.target.value)}
                  placeholder="Street address"
                  className="border border-border rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="city" className="text-sm text-foreground">City</Label>
                  <Input
                    id="city"
                    value={form.city}
                    onChange={(e) => handleChange("city", e.target.value)}
                    placeholder="New Delhi"
                    className="border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="state" className="text-sm text-foreground">State</Label>
                  <Input
                    id="state"
                    value={form.state}
                    onChange={(e) => handleChange("state", e.target.value)}
                    placeholder="Delhi"
                    className="border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pincode" className="text-sm text-foreground">Pin Code</Label>
                  <Input
                    id="pincode"
                    value={form.pincode}
                    onChange={(e) => handleChange("pincode", e.target.value)}
                    placeholder="110001"
                    maxLength={6}
                    className="border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-border" />

          {/* Logo */}
          <div>
            <div className="space-y-2">
              <Label htmlFor="logo" className="flex items-center gap-1.5 text-sm text-foreground">
                <Image className="h-3.5 w-3.5 text-muted-foreground" />
                Logo URL
              </Label>
              <Input
                id="logo"
                value={form.logo}
                onChange={(e) => handleChange("logo", e.target.value)}
                placeholder="https://storage.example.com/logo.png"
                className="border border-border rounded-lg px-3 py-2 text-sm"
              />
              {form.logo && (
                <div className="mt-2">
                  <img
                    src={form.logo}
                    alt="School logo preview"
                    className="h-16 w-16 object-contain rounded-lg border border-border"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Message */}
          {message && (
            <div
              className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg border ${
                message.type === "success"
                  ? "bg-green-50 text-green-700 border-green-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {message.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              {message.text}
            </div>
          )}

          {/* Save */}
          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={saving || !form.name.trim()}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
