"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";

export function AddClassDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [numericGrade, setNumericGrade] = useState("");
  const [boardType, setBoardType] = useState("CBSE");
  const [sections, setSections] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const res = await fetch("/api/v1/academics/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        numericGrade: parseInt(numericGrade),
        boardType,
        sections: sections
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });

    if (res.ok) {
      setOpen(false);
      setName("");
      setNumericGrade("");
      setBoardType("CBSE");
      setSections("");
      router.refresh();
    } else {
      const d = (await res.json()) as { error?: string };
      setError(d.error ?? "Failed to create class");
    }
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Class
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Class</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Class 7 / Grade 10"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="numericGrade">Numeric Grade</Label>
            <Input
              id="numericGrade"
              type="number"
              required
              min={1}
              max={12}
              value={numericGrade}
              onChange={(e) => setNumericGrade(e.target.value)}
              placeholder="7"
            />
          </div>
          <div className="space-y-2">
            <Label>Board Type</Label>
            <Select value={boardType} onValueChange={setBoardType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CBSE">CBSE</SelectItem>
                <SelectItem value="ICSE">ICSE</SelectItem>
                <SelectItem value="STATE">State Board</SelectItem>
                <SelectItem value="IB">IB</SelectItem>
                <SelectItem value="IGCSE">IGCSE</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sections">Sections (comma-separated)</Label>
            <Input
              id="sections"
              value={sections}
              onChange={(e) => setSections(e.target.value)}
              placeholder="A,B,C"
            />
          </div>
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="flex-1">
              {saving ? "Creating..." : "Create Class"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
