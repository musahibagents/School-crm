"use client";

import { useState, useEffect, useCallback } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  Bell, CheckCheck, ChevronDown, AlertCircle, CreditCard,
  CalendarCheck, BookOpen, FileText, Megaphone, Clock, Monitor, Settings, Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
  channels: string[];
}

interface Pagination {
  page: number;
  totalPages: number;
  hasMore: boolean;
  total: number;
}

const TYPE_FILTERS = [
  { label: "All", value: "ALL" },
  { label: "Attendance", value: "ATTENDANCE" },
  { label: "Fees", value: "FEES" },
  { label: "Marks", value: "MARKS" },
  { label: "Leave", value: "LEAVE" },
  { label: "General", value: "GENERAL" },
] as const;

const TYPE_ICONS: Record<string, React.ReactNode> = {
  ATTENDANCE_ABSENT: <AlertCircle className="h-4 w-4" />,
  ATTENDANCE_SUMMARY: <CalendarCheck className="h-4 w-4" />,
  LEAVE_APPLIED: <FileText className="h-4 w-4" />,
  LEAVE_APPROVED: <CalendarCheck className="h-4 w-4" />,
  LEAVE_REJECTED: <AlertCircle className="h-4 w-4" />,
  FEE_DUE: <CreditCard className="h-4 w-4" />,
  FEE_PAID: <CreditCard className="h-4 w-4" />,
  MARKS_PUBLISHED: <BookOpen className="h-4 w-4" />,
  PTM_SCHEDULED: <Users className="h-4 w-4" />,
  EXAM_SCHEDULED: <BookOpen className="h-4 w-4" />,
  PERFORMANCE_REPORT: <BookOpen className="h-4 w-4" />,
  GENERAL_ANNOUNCEMENT: <Megaphone className="h-4 w-4" />,
  TIMETABLE_CHANGE: <Clock className="h-4 w-4" />,
  SUBSTITUTE_CLASS: <Users className="h-4 w-4" />,
  ONLINE_CLASS_SCHEDULED: <Monitor className="h-4 w-4" />,
  SYSTEM: <Settings className="h-4 w-4" />,
};

const TYPE_COLORS: Record<string, string> = {
  ATTENDANCE_ABSENT: "bg-red-100 text-red-600",
  FEE_DUE: "bg-amber-100 text-amber-600",
  MARKS_PUBLISHED: "bg-blue-100 text-blue-600",
  LEAVE_APPROVED: "bg-green-100 text-green-600",
  LEAVE_REJECTED: "bg-red-100 text-red-600",
  GENERAL_ANNOUNCEMENT: "bg-primary/10 text-primary",
};

function matchesFilter(type: string, filter: string): boolean {
  if (filter === "ALL") return true;
  if (filter === "ATTENDANCE") return type.startsWith("ATTENDANCE");
  if (filter === "FEES") return type.startsWith("FEE");
  if (filter === "MARKS") return type === "MARKS_PUBLISHED";
  if (filter === "LEAVE") return type.startsWith("LEAVE");
  if (filter === "GENERAL")
    return [
      "GENERAL_ANNOUNCEMENT", "SYSTEM", "PTM_SCHEDULED", "EXAM_SCHEDULED",
      "PERFORMANCE_REPORT", "TIMETABLE_CHANGE", "SUBSTITUTE_CLASS", "ONLINE_CLASS_SCHEDULED",
    ].includes(type);
  return true;
}

interface CircularItem {
  id: string;
  title: string;
  content: string;
  targetRoles: string[];
  publishedAt: string;
  fileUrl: string | null;
  publishedBy: { id: string; name: string };
}

const PAGE_SIZE = 20;

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [markingAll, setMarkingAll] = useState(false);
  const [circulars, setCirculars] = useState<CircularItem[]>([]);
  const [circularsLoading, setCircularsLoading] = useState(true);

  const fetchNotifications = useCallback(async (pageNum: number, replace: boolean) => {
    try {
      if (replace) setLoading(true);
      else setLoadingMore(true);
      const res = await fetch(`/api/v1/notifications?page=${pageNum}&limit=${PAGE_SIZE}`);
      if (res.ok) {
        const data = await res.json();
        const newNotifs: Notification[] = data.notifications ?? [];
        setNotifications((prev) => (replace ? newNotifs : [...prev, ...newNotifs]));
        setPagination(data.pagination ?? null);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(1, true);
  }, [fetchNotifications]);

  useEffect(() => {
    async function fetchCirculars() {
      try {
        const res = await fetch("/api/v1/circulars");
        if (res.ok) {
          const data = await res.json();
          setCirculars(data.circulars ?? []);
        }
      } catch {
        // ignore
      } finally {
        setCircularsLoading(false);
      }
    }
    fetchCirculars();
  }, []);

  const markRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await fetch(`/api/v1/notifications/${id}`, { method: "PATCH" });
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await fetch("/api/v1/notifications", { method: "PATCH" });
      if (res.ok) setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } finally {
      setMarkingAll(false);
    }
  };

  const loadMore = async () => {
    const nextPage = page + 1;
    setPage(nextPage);
    await fetchNotifications(nextPage, false);
  };

  const filtered = notifications.filter((n) => matchesFilter(n.type, filter));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
        <div>
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-48 mt-2" />
        </div>
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="flex gap-3">
                <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      <Tabs defaultValue="notifications" className="space-y-6">
        <TabsList>
          <TabsTrigger value="notifications">
            Notifications
            {unreadCount > 0 && (
              <Badge className="ml-1.5 bg-primary text-primary-foreground text-[10px] px-1.5 py-0">
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="circulars">
            Circulars
            {circulars.length > 0 && (
              <Badge className="ml-1.5 bg-muted text-muted-foreground text-[10px] px-1.5 py-0">
                {circulars.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="circulars">
          {circularsLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-5">
                    <div className="h-5 w-48 bg-muted rounded mb-2" />
                    <div className="h-3 w-full bg-muted rounded mb-1" />
                    <div className="h-3 w-3/4 bg-muted rounded" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : circulars.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No circulars yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {circulars.map((c) => (
                <Card key={c.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{c.title}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {new Date(c.publishedAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      &middot; {c.publishedBy.name}
                    </p>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{c.content}</p>
                    {c.fileUrl && (
                      <a
                        href={c.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary mt-2 hover:underline"
                      >
                        <FileText className="h-3 w-3" />
                        View Attachment
                      </a>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="notifications">
      {/* ── Page Header ─────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">
            Notifications
            {unreadCount > 0 && (
              <Badge className="ml-2 bg-primary text-primary-foreground text-xs align-middle">
                {unreadCount} unread
              </Badge>
            )}
          </h1>
          {pagination && (
            <p className="text-sm text-muted-foreground mt-1">
              {pagination.total} total notifications
            </p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead} disabled={markingAll}>
            <CheckCheck className="h-4 w-4 mr-2" />
            {markingAll ? "Marking..." : "Mark all read"}
          </Button>
        )}
      </div>

      {/* ── Filter Tabs ─────────────────────────────── */}
      <Card className="overflow-hidden">
        <div className="flex gap-0 overflow-x-auto border-b border-border px-4">
          {TYPE_FILTERS.map((f) => {
            const count =
              f.value === "ALL"
                ? notifications.filter((n) => !n.isRead).length
                : notifications.filter((n) => !n.isRead && matchesFilter(n.type, f.value)).length;
            return (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "px-3 py-3 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors",
                  filter === f.value
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {f.label}
                {count > 0 && (
                  <Badge className="ml-1.5 bg-red-100 text-red-600 text-xs px-1.5 py-0">
                    {count}
                  </Badge>
                )}
              </button>
            );
          })}
        </div>

        {/* ── Notification List ────────────────────────── */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
              <Bell className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="text-base font-semibold text-foreground">No Notifications</h3>
            <p className="text-sm text-muted-foreground mt-1">
              No notifications in this category.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((n) => {
              const iconColor = TYPE_COLORS[n.type] ?? "bg-muted text-muted-foreground";
              const studentName =
                n.data && typeof n.data === "object"
                  ? (n.data as Record<string, unknown>).studentName as string | undefined
                  : undefined;

              return (
                <div
                  key={n.id}
                  onClick={() => !n.isRead && markRead(n.id)}
                  className={cn(
                    "flex gap-3 items-start px-5 py-4 cursor-pointer transition-colors",
                    n.isRead ? "hover:bg-muted/50" : "bg-primary/5 hover:bg-primary/10 border-l-4 border-l-primary"
                  )}
                >
                  <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", iconColor)}>
                    {TYPE_ICONS[n.type] ?? <Bell className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn(
                        "text-sm leading-snug",
                        n.isRead ? "text-foreground" : "font-semibold text-foreground"
                      )}>
                        {n.title}
                        {!n.isRead && (
                          <span className="ml-2 inline-block w-2 h-2 bg-primary rounded-full align-middle" />
                        )}
                      </p>
                      <span className="text-xs text-muted-foreground shrink-0 whitespace-nowrap">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5 leading-snug">{n.message}</p>
                    {studentName && (
                      <p className="text-xs text-muted-foreground mt-1">For: {studentName}</p>
                    )}
                  </div>
                </div>
              );
            })}

            {pagination?.hasMore && (
              <div className="p-4 text-center">
                <Button variant="ghost" size="sm" onClick={loadMore} disabled={loadingMore}>
                  <ChevronDown className="h-4 w-4 mr-2" />
                  {loadingMore ? "Loading..." : "Load more"}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
