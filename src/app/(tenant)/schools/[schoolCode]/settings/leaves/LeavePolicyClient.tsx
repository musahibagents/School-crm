"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Save } from "lucide-react";

interface PolicyRow {
  leaveType: string;
  maxDaysPerYear: number;
  carryForward: boolean;
  allowHalfDay: boolean;
}

interface Props {
  initialPolicies: PolicyRow[];
  schoolCode: string;
}

const LEAVE_TYPE_LABELS: Record<string, string> = {
  MEDICAL: "Medical Leave",
  CASUAL: "Casual Leave",
  PRIVILEGE: "Privilege / Earned Leave",
  MATERNITY: "Maternity Leave",
  PATERNITY: "Paternity Leave",
  BEREAVEMENT: "Bereavement Leave",
  UNPAID: "Unpaid Leave",
};

export default function LeavePolicyClient({ initialPolicies, schoolCode }: Props) {
  const [policies, setPolicies] = useState<PolicyRow[]>(initialPolicies);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function updatePolicy(index: number, field: keyof PolicyRow, value: unknown) {
    setPolicies((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
    setSaved(false);
  }

  async function handleSaveAll() {
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/v1/settings/leave-policy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ policies }),
      });
      if (res.ok) {
        setSaved(true);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Leave Types</CardTitle>
        <Button onClick={handleSaveAll} disabled={saving} size="sm">
          <Save className="h-4 w-4 mr-2" />
          {saving ? "Saving..." : saved ? "Saved!" : "Save All"}
        </Button>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Leave Type</TableHead>
                <TableHead className="w-[140px]">Max Days / Year</TableHead>
                <TableHead className="w-[120px] text-center">Carry Forward</TableHead>
                <TableHead className="w-[120px] text-center">Allow Half Day</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {policies.map((policy, i) => (
                <TableRow key={policy.leaveType}>
                  <TableCell className="font-medium">
                    {LEAVE_TYPE_LABELS[policy.leaveType] ?? policy.leaveType}
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min={0}
                      max={365}
                      value={policy.maxDaysPerYear}
                      onChange={(e) =>
                        updatePolicy(i, "maxDaysPerYear", parseInt(e.target.value, 10) || 0)
                      }
                      className="w-24"
                    />
                  </TableCell>
                  <TableCell className="text-center">
                    <Switch
                      checked={policy.carryForward}
                      onCheckedChange={(v) => updatePolicy(i, "carryForward", v)}
                    />
                  </TableCell>
                  <TableCell className="text-center">
                    <Switch
                      checked={policy.allowHalfDay}
                      onCheckedChange={(v) => updatePolicy(i, "allowHalfDay", v)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
