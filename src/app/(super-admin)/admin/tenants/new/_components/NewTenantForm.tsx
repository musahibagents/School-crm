"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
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

type CreatedResult = {
  tenant: { id: string; name: string; slug: string; schoolCode: string };
  admin: {
    uniqueId: string;
    name: string;
    email: string | null;
    tempPassword?: string;
  };
};

export default function NewTenantForm() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<CreatedResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();

  const [form, setForm] = useState({
    name: "",
    schoolCode: "",
    slug: "",
    subscriptionTier: "BASIC",
    adminName: "",
    adminPhone: "",
    adminUniqueId: "",
    adminDob: "",
  });

  function handleNameChange(value: string) {
    const slug = value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 60);
    setForm((prev) => ({ ...prev, name: value, slug }));
  }

  function handleCodeChange(value: string) {
    const code = value
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 6);
    setForm((prev) => ({ ...prev, schoolCode: code }));
  }

  useEffect(() => {
    if (form.schoolCode.length >= 2) {
      const suggested = `${currentYear}ADM${form.schoolCode}001`;
      setForm((prev) => ({ ...prev, adminUniqueId: suggested }));
    }
  }, [form.schoolCode, currentYear]);

  function dobToPassword(isoDate: string): string {
    if (!isoDate) return "";
    const [y, m, d] = isoDate.split("-");
    return `${d}${m}${y}`;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!/^[A-Z]{2,6}$/.test(form.schoolCode)) {
      setError("School code must be 2-6 uppercase letters only.");
      return;
    }

    const adminPassword = dobToPassword(form.adminDob);
    if (!adminPassword) {
      setError("Admin date of birth is required to generate the default password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/v1/admin/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          schoolCode: form.schoolCode,
          slug: form.slug,
          subscriptionTier: form.subscriptionTier,
          adminName: form.adminName,
          adminPhone: form.adminPhone,
          adminUniqueId: form.adminUniqueId,
          adminPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(
          typeof data.error === "string" ? data.error : JSON.stringify(data.error)
        );
        return;
      }
      setResult(data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Success screen
  if (result) {
    return (
      <Card className="max-w-lg mx-auto">
        <CardContent className="p-8 text-center">
          <div className="h-12 w-12 rounded-xl bg-green-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="h-6 w-6 text-green-600" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-1">
            School Created!
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            {result.tenant.name} is now live on the platform.
          </p>

          <div className="bg-muted rounded-lg p-4 text-left mb-6 space-y-2 text-sm">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
              Admin Credentials
            </h3>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Name</span>
              <span className="font-medium text-foreground">{result.admin.name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Login ID</span>
              <span className="font-mono font-bold text-primary">
                {result.admin.uniqueId}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Default Password</span>
              <span className="text-amber-700 italic text-right">
                Admin&apos;s date of birth (DDMMYYYY)
              </span>
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              The admin must change this password on first login.
            </p>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" asChild>
              <Link href="/admin/tenants">Back to Schools</Link>
            </Button>
            <Button className="flex-1" asChild>
              <Link href={`/admin/tenants/${result.tenant.id}`}>View School</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Form
  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      {/* School Details */}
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
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Delhi Public School Rohini"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="schoolCode">
                School Code <span className="text-destructive">*</span>
              </Label>
              <Input
                id="schoolCode"
                required
                minLength={2}
                maxLength={6}
                value={form.schoolCode}
                onChange={(e) => handleCodeChange(e.target.value)}
                placeholder="e.g. DPS"
                className="font-mono uppercase"
              />
              <p className="text-xs text-muted-foreground">
                2-6 uppercase letters. Embedded in all student IDs.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">
                Slug <span className="text-destructive">*</span>
              </Label>
              <Input
                id="slug"
                required
                value={form.slug}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    slug: e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, "")
                      .slice(0, 60),
                  }))
                }
                placeholder="e.g. dps-rohini"
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                URL: <span className="font-semibold">/schools/{form.slug || "..."}</span>
              </p>
            </div>
          </div>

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
                <SelectItem value="BASIC">Basic — up to 500 students</SelectItem>
                <SelectItem value="STANDARD">Standard — up to 1,000 students</SelectItem>
                <SelectItem value="PREMIUM">Premium — up to 2,000 students</SelectItem>
                <SelectItem value="ENTERPRISE">Enterprise — unlimited</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Subscription starts as <strong>TRIAL</strong> by default.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Admin Account */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Tenant Admin Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="adminName">
              Admin Full Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="adminName"
              required
              value={form.adminName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, adminName: e.target.value }))
              }
              placeholder="e.g. Ramesh Kumar Sharma"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="adminPhone">
                Admin Phone <span className="text-destructive">*</span>
              </Label>
              <Input
                id="adminPhone"
                type="tel"
                required
                value={form.adminPhone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, adminPhone: e.target.value }))
                }
                placeholder="+91 98765 43210"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminUniqueId">Admin Unique ID</Label>
              <Input
                id="adminUniqueId"
                value={form.adminUniqueId}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    adminUniqueId: e.target.value.toUpperCase(),
                  }))
                }
                placeholder={`${currentYear}ADMXXX001`}
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Auto-suggested as {currentYear}ADM{form.schoolCode || "CODE"}001
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="adminDob">
              Admin Date of Birth <span className="text-destructive">*</span>
            </Label>
            <Input
              id="adminDob"
              type="date"
              required
              value={form.adminDob}
              max={new Date().toISOString().split("T")[0]}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, adminDob: e.target.value }))
              }
            />
            {form.adminDob && (
              <p className="text-xs text-amber-600 font-medium">
                Default password:{" "}
                <span className="font-mono">{dobToPassword(form.adminDob)}</span>{" "}
                — admin must change on first login.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-3">
        <Button variant="outline" asChild>
          <Link href="/admin/tenants">Cancel</Link>
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating School..." : "Create School"}
        </Button>
      </div>
    </form>
  );
}
