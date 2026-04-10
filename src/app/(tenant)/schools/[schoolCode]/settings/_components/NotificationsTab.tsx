"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface NotificationPreference {
  sms: boolean;
  email: boolean;
  inApp: boolean;
}

interface SmsTemplate {
  event: string;
  label: string;
  template: string;
}

const EVENT_LABELS: Record<string, string> = {
  attendance_absent: "Attendance Absent Alerts",
  fee_due_reminder: "Fee Due Reminders",
  leave_status_update: "Leave Status Updates",
  exam_schedule_alert: "Exam Schedule Alerts",
  general_announcement: "General Announcements",
};

export function NotificationsTab() {
  const [preferences, setPreferences] = useState<Record<string, NotificationPreference>>({});
  const [smsTemplates, setSmsTemplates] = useState<SmsTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchPreferences();
  }, []);

  async function fetchPreferences() {
    try {
      const res = await fetch("/api/v1/settings/notifications");
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setPreferences(data.preferences);
      setSmsTemplates(data.smsTemplates || []);
    } catch (err) {
      setMessage({
        type: "error",
        text: "Failed to load notification preferences.",
      });
    } finally {
      setLoading(false);
    }
  }

  function toggleChannel(event: string, channel: keyof NotificationPreference) {
    setPreferences((prev) => ({
      ...prev,
      [event]: {
        ...prev[event],
        [channel]: !prev[event]?.[channel],
      },
    }));
    setMessage(null);
  }

  async function handleSave() {
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/v1/settings/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save");
      }

      setMessage({ type: "success", text: "Notification preferences saved." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save preferences.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <div className="animate-pulse text-sm text-gray-400">
              Loading notification preferences...
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Notification Toggles */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
          <CardDescription>
            Control which events trigger notifications and through which channels.
          </CardDescription>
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

          {/* Header */}
          <div className="hidden md:grid grid-cols-[1fr_80px_80px_80px] gap-4 px-4 py-2 text-xs font-medium text-gray-500 uppercase tracking-wide">
            <span>Event Type</span>
            <span className="text-center">SMS</span>
            <span className="text-center">Email</span>
            <span className="text-center">In-App</span>
          </div>

          {/* Rows */}
          <div className="divide-y">
            {Object.entries(preferences).map(([event, pref]) => (
              <div
                key={event}
                className="grid grid-cols-1 md:grid-cols-[1fr_80px_80px_80px] gap-4 px-4 py-3 items-center"
              >
                <span className="text-sm font-medium">
                  {EVENT_LABELS[event] || event}
                </span>

                {/* SMS toggle */}
                <div className="flex items-center gap-2 md:justify-center">
                  <span className="text-xs text-gray-400 md:hidden">SMS</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pref.sms}
                    onClick={() => toggleChannel(event, "sms")}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2 ${
                      pref.sms ? "bg-zinc-900" : "bg-gray-200"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition-transform ${
                        pref.sms ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {/* Email toggle */}
                <div className="flex items-center gap-2 md:justify-center">
                  <span className="text-xs text-gray-400 md:hidden">Email</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pref.email}
                    onClick={() => toggleChannel(event, "email")}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2 ${
                      pref.email ? "bg-zinc-900" : "bg-gray-200"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition-transform ${
                        pref.email ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {/* In-App toggle */}
                <div className="flex items-center gap-2 md:justify-center">
                  <span className="text-xs text-gray-400 md:hidden">In-App</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pref.inApp}
                    onClick={() => toggleChannel(event, "inApp")}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2 ${
                      pref.inApp ? "bg-zinc-900" : "bg-gray-200"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition-transform ${
                        pref.inApp ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save Preferences"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* SMS Templates (Read-only) */}
      <Card>
        <CardHeader>
          <CardTitle>SMS Templates</CardTitle>
          <CardDescription>
            DLT-registered templates used for SMS notifications. These are pre-approved by telecom
            regulators and cannot be edited from here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {smsTemplates.length === 0 ? (
            <p className="text-sm text-gray-400 py-4 text-center">
              No SMS templates configured.
            </p>
          ) : (
            <div className="space-y-4">
              {smsTemplates.map((tpl) => (
                <div key={tpl.event} className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{tpl.label}</span>
                    <Badge variant="secondary">DLT Registered</Badge>
                  </div>
                  <div className="bg-gray-50 rounded p-3 text-sm text-gray-600 font-mono">
                    {tpl.template}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              <strong>About DLT Compliance:</strong> Indian telecom regulations require all
              bulk SMS to use DLT-registered templates. Template IDs are configured in the
              server environment variables (MSG91_TEMPLATE_*). To register new templates,
              contact your SMS provider (MSG91) and complete the DLT registration process.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
