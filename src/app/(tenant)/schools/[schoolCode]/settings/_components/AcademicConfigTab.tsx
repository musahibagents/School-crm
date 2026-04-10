"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CalendarDays,
  Clock,
  Plus,
  X,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ClipboardList,
  ExternalLink,
} from "lucide-react";
import type { AcademicYearData } from "./SettingsTabs";

interface AcademicConfigTabProps {
  academicYears: AcademicYearData[];
}

export function AcademicConfigTab({ academicYears: initialYears }: AcademicConfigTabProps) {
  const [years, setYears] = useState(initialYears);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settingCurrent, setSettingCurrent] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [newYear, setNewYear] = useState({
    name: "",
    startDate: "",
    endDate: "",
    isCurrent: false,
  });

  async function handleCreateYear() {
    if (!newYear.name.trim() || !newYear.startDate || !newYear.endDate) return;

    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/v1/settings/academic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newYear),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create academic year");
      }

      const data = await res.json();
      setYears((prev) => {
        // If new year is current, unset others
        if (data.academicYear.isCurrent) {
          return [data.academicYear, ...prev.map((y) => ({ ...y, isCurrent: false }))];
        }
        return [data.academicYear, ...prev];
      });

      setNewYear({ name: "", startDate: "", endDate: "", isCurrent: false });
      setShowForm(false);
      setMessage({ type: "success", text: "Academic year created successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create academic year.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSetCurrent(id: string) {
    setSettingCurrent(id);
    setMessage(null);

    try {
      const res = await fetch("/api/v1/settings/academic", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isCurrent: true }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update");
      }

      setYears((prev) =>
        prev.map((y) => ({
          ...y,
          isCurrent: y.id === id,
        }))
      );
      setMessage({ type: "success", text: "Current academic year updated." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update.",
      });
    } finally {
      setSettingCurrent(null);
    }
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <div className="space-y-6">
      {/* Academic Years */}
      <div className="bg-white rounded-lg border border-border shadow-sm">
        <div className="p-6 border-b border-border flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Academic Years</h3>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Manage academic year periods for your school.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? (
              <>
                <X className="h-4 w-4 mr-1.5" />
                Cancel
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 mr-1.5" />
                Add Year
              </>
            )}
          </Button>
        </div>
        <div className="p-6 space-y-4">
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

          {/* Create form */}
          {showForm && (
            <div className="border border-border rounded-lg p-4 space-y-4 bg-muted/30">
              <h4 className="text-sm font-semibold text-foreground">New Academic Year</h4>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="yearName" className="text-sm text-foreground">Name</Label>
                  <Input
                    id="yearName"
                    value={newYear.name}
                    onChange={(e) => setNewYear((p) => ({ ...p, name: e.target.value }))}
                    placeholder="2025-26"
                    className="border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="startDate" className="text-sm text-foreground">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={newYear.startDate}
                    onChange={(e) => setNewYear((p) => ({ ...p, startDate: e.target.value }))}
                    className="border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate" className="text-sm text-foreground">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={newYear.endDate}
                    onChange={(e) => setNewYear((p) => ({ ...p, endDate: e.target.value }))}
                    className="border border-border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newYear.isCurrent}
                      onChange={(e) =>
                        setNewYear((p) => ({ ...p, isCurrent: e.target.checked }))
                      }
                      className="rounded border-border"
                    />
                    Set as current
                  </label>
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  onClick={handleCreateYear}
                  disabled={saving || !newYear.name.trim() || !newYear.startDate || !newYear.endDate}
                >
                  {saving ? "Creating..." : "Create Year"}
                </Button>
              </div>
            </div>
          )}

          {/* Year list */}
          {years.length === 0 ? (
            <div className="text-center py-8">
              <CalendarDays className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                No academic years configured yet. Click &quot;Add Year&quot; to create one.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {years.map((year) => (
                <div
                  key={year.id}
                  className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">{year.name}</span>
                      {year.isCurrent && <Badge variant="success">Current</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(year.startDate)} - {formatDate(year.endDate)}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {year._count.classes} class{year._count.classes !== 1 ? "es" : ""}
                      </span>
                      <span className="flex items-center gap-1">
                        <ClipboardList className="h-3 w-3" />
                        {year._count.exams} exam{year._count.exams !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                  {!year.isCurrent && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSetCurrent(year.id)}
                      disabled={settingCurrent === year.id}
                    >
                      {settingCurrent === year.id ? "Setting..." : "Set as Current"}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Period Configuration */}
      <div className="bg-white rounded-lg border border-border shadow-sm">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Period Configuration</h3>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Configure the daily timetable structure for your school.
          </p>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <p className="text-sm text-amber-800">
                Period timing configuration (number of periods, durations, break times) is
                managed through the{" "}
                <a href="timetable/manage" className="inline-flex items-center gap-1 underline font-medium">
                  Timetable Management
                  <ExternalLink className="h-3 w-3" />
                </a>{" "}
                page. The current schema stores period data on individual timetable slots
                (startTime, endTime, periodNumber).
              </p>
            </div>
          </div>

          {/* Reference period structure */}
          <div>
            <h4 className="text-sm font-medium text-foreground mb-3">
              Typical Period Structure (Reference)
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { period: 1, time: "08:00 - 08:45" },
                { period: 2, time: "08:45 - 09:30" },
                { period: 3, time: "09:30 - 10:15" },
                { period: 4, time: "10:15 - 11:00" },
                { period: "Recess", time: "11:00 - 11:30" },
                { period: 5, time: "11:30 - 12:15" },
                { period: 6, time: "12:15 - 13:00" },
                { period: 7, time: "13:00 - 13:45" },
                { period: 8, time: "13:45 - 14:30" },
              ].map((p, i) => (
                <div
                  key={i}
                  className={`text-sm p-2.5 rounded-lg border ${
                    p.period === "Recess"
                      ? "bg-amber-50 border-amber-200 text-amber-700"
                      : "bg-muted/30 border-border"
                  }`}
                >
                  <span className="font-medium text-foreground">
                    {typeof p.period === "number" ? `Period ${p.period}` : p.period}
                  </span>
                  <br />
                  <span className="text-xs text-muted-foreground">{p.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
