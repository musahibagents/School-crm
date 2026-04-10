"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { FileText, Plus, X } from "lucide-react";
import type { UserRole } from "@prisma/client";

interface Circular {
  id: string;
  title: string;
  content: string;
  targetRoles: string[];
  targetClassIds: string[];
  fileUrl: string | null;
  isActive: boolean;
  publishedAt: string;
  publishedBy: { id: string; name: string };
}

interface ClassOption {
  id: string;
  name: string;
  numericGrade: number;
}

const ALL_ROLES: UserRole[] = ["PROFESSOR", "PARENT", "SUPPORT_STAFF"];

interface CircularsClientProps {
  schoolCode: string;
  userRole: UserRole;
}

// Simple dialog components inline since we need them
function DialogWrapper({ children, open, onOpenChange }: { children: React.ReactNode; open: boolean; onOpenChange: (o: boolean) => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={() => onOpenChange(false)} />
      <div className="relative z-50 w-full max-w-lg mx-4 bg-background rounded-xl shadow-xl border p-6 max-h-[90vh] overflow-y-auto">
        {children}
      </div>
    </div>
  );
}

export function CircularsClient({ schoolCode, userRole }: CircularsClientProps) {
  const [circulars, setCirculars] = useState<Circular[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [classes, setClasses] = useState<ClassOption[]>([]);

  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<UserRole[]>([]);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = userRole === "TENANT_ADMIN";

  useEffect(() => {
    fetchCirculars();
    if (isAdmin) fetchClasses();
  }, [isAdmin]);

  async function fetchCirculars() {
    try {
      const res = await fetch("/api/v1/circulars");
      if (res.ok) {
        const data = await res.json();
        setCirculars(data.circulars);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  async function fetchClasses() {
    try {
      const res = await fetch(`/api/v1/classes`);
      if (res.ok) {
        const data = await res.json();
        setClasses(data.classes ?? data.data ?? []);
      }
    } catch {
      // ignore
    }
  }

  async function handleCreate() {
    if (!title.trim() || !content.trim() || selectedRoles.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/circulars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          targetRoles: selectedRoles,
          targetClassIds: selectedClassIds,
        }),
      });
      if (res.ok) {
        setTitle("");
        setContent("");
        setSelectedRoles([]);
        setSelectedClassIds([]);
        setShowCreate(false);
        fetchCirculars();
      }
    } catch {
      // ignore
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeactivate(circularId: string) {
    try {
      await fetch("/api/v1/circulars", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ circularId }),
      });
      fetchCirculars();
    } catch {
      // ignore
    }
  }

  function toggleRole(role: UserRole) {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  }

  function toggleClass(classId: string) {
    setSelectedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((c) => c !== classId) : [...prev, classId]
    );
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const roleColors: Record<string, string> = {
    PROFESSOR: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    PARENT: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    SUPPORT_STAFF: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
    TENANT_ADMIN: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Circulars</h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin ? "Manage and publish school circulars" : "School announcements and circulars"}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Circular
          </Button>
        )}
      </div>

      {/* Create dialog */}
      <DialogWrapper open={showCreate} onOpenChange={setShowCreate}>
        <h2 className="text-lg font-semibold mb-4">Create Circular</h2>
        <div className="space-y-4">
          <div>
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Circular title"
            />
          </div>
          <div>
            <Label htmlFor="content">Content</Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write the circular content..."
              rows={6}
            />
          </div>
          <div>
            <Label>Target Roles</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {ALL_ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => toggleRole(role)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
                    selectedRoles.includes(role)
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted text-muted-foreground border-border hover:border-primary"
                  )}
                >
                  {role.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
          {classes.length > 0 && (
            <div>
              <Label>Target Classes (optional)</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {classes.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => toggleClass(cls.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
                      selectedClassIds.includes(cls.id)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted text-muted-foreground border-border hover:border-primary"
                    )}
                  >
                    {cls.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!title.trim() || !content.trim() || selectedRoles.length === 0 || submitting}
            >
              {submitting ? "Publishing..." : "Publish"}
            </Button>
          </div>
        </div>
      </DialogWrapper>

      {/* Circulars list */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-5 w-48 bg-muted rounded" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="h-3 w-full bg-muted rounded" />
                  <div className="h-3 w-3/4 bg-muted rounded" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : circulars.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No circulars yet</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {circulars.map((circular) => (
            <Card key={circular.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base leading-tight">{circular.title}</CardTitle>
                  {isAdmin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeactivate(circular.id)}
                      title="Deactivate"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{formatDate(circular.publishedAt)}</span>
                  <span>by {circular.publishedBy.name}</span>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-3 mb-3 whitespace-pre-wrap">
                  {circular.content}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {circular.targetRoles.map((role) => (
                    <span
                      key={role}
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-medium",
                        roleColors[role] ?? "bg-muted text-muted-foreground"
                      )}
                    >
                      {role.replace("_", " ")}
                    </span>
                  ))}
                </div>
                {circular.fileUrl && (
                  <a
                    href={circular.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary mt-2 hover:underline"
                  >
                    <FileText className="h-3 w-3" />
                    Attachment
                  </a>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
