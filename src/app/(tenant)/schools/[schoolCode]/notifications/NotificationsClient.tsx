"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow, parseISO } from "date-fns";
import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Inbox,
  AlertCircle,
  CalendarCheck,
  BookOpen,
  DollarSign,
  Clock,
  Users,
  Monitor,
  Megaphone,
  Settings,
  BarChart3,
  Wallet,
  GraduationCap,
  FileText,
  UserCheck,
} from "lucide-react";

type NotificationType =
  | "ATTENDANCE_ABSENT"
  | "ATTENDANCE_SUMMARY"
  | "LEAVE_APPLIED"
  | "LEAVE_APPROVED"
  | "LEAVE_REJECTED"
  | "FEE_DUE"
  | "FEE_PAID"
  | "MARKS_PUBLISHED"
  | "TIMETABLE_CHANGE"
  | "SUBSTITUTE_CLASS"
  | "PTM_SCHEDULED"
  | "EXAM_SCHEDULED"
  | "PERFORMANCE_REPORT"
  | "SALARY_PROCESSED"
  | "GENERAL_ANNOUNCEMENT"
  | "ONLINE_CLASS_SCHEDULED"
  | "SYSTEM";

interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  senderName: string | null;
  senderRole: string | null;
}

interface Props {
  schoolCode: string;
  notifications: NotificationItem[];
  page: number;
  totalPages: number;
  total: number;
  unreadCount: number;
}

const TYPE_CONFIG: Record<
  NotificationType,
  { icon: typeof Bell; label: string; iconColor: string }
> = {
  ATTENDANCE_ABSENT: { icon: AlertCircle, label: "Attendance", iconColor: "text-red-500" },
  ATTENDANCE_SUMMARY: { icon: BarChart3, label: "Attendance", iconColor: "text-blue-500" },
  LEAVE_APPLIED: { icon: FileText, label: "Leave", iconColor: "text-yellow-600" },
  LEAVE_APPROVED: { icon: CheckCheck, label: "Leave", iconColor: "text-green-500" },
  LEAVE_REJECTED: { icon: AlertCircle, label: "Leave", iconColor: "text-red-500" },
  FEE_DUE: { icon: DollarSign, label: "Fee", iconColor: "text-orange-500" },
  FEE_PAID: { icon: Wallet, label: "Fee", iconColor: "text-green-500" },
  MARKS_PUBLISHED: { icon: BookOpen, label: "Marks", iconColor: "text-indigo-500" },
  TIMETABLE_CHANGE: { icon: CalendarCheck, label: "Timetable", iconColor: "text-purple-500" },
  SUBSTITUTE_CLASS: { icon: UserCheck, label: "Substitute", iconColor: "text-yellow-600" },
  PTM_SCHEDULED: { icon: Users, label: "PTM", iconColor: "text-teal-500" },
  EXAM_SCHEDULED: { icon: GraduationCap, label: "Exam", iconColor: "text-pink-500" },
  PERFORMANCE_REPORT: { icon: BarChart3, label: "Report", iconColor: "text-blue-500" },
  SALARY_PROCESSED: { icon: DollarSign, label: "Salary", iconColor: "text-green-500" },
  GENERAL_ANNOUNCEMENT: { icon: Megaphone, label: "Announcement", iconColor: "text-gray-500" },
  ONLINE_CLASS_SCHEDULED: { icon: Monitor, label: "Online Class", iconColor: "text-indigo-500" },
  SYSTEM: { icon: Settings, label: "System", iconColor: "text-gray-500" },
};

export default function NotificationsClient({
  schoolCode,
  notifications: initialNotifications,
  page,
  totalPages,
  total,
  unreadCount: initialUnread,
}: Props) {
  const router = useRouter();
  const [markingAll, setMarkingAll] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnread);
  const [localRead, setLocalRead] = useState<Set<string>>(new Set());

  async function markAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const res = await fetch("/api/v1/notifications", { method: "PATCH" });
      if (res.ok) {
        setUnreadCount(0);
        setLocalRead(
          new Set(
            initialNotifications.filter((n) => !n.isRead).map((n) => n.id)
          )
        );
        router.refresh();
      }
    } catch {
      // silent
    } finally {
      setMarkingAll(false);
    }
  }

  async function markOneRead(notifId: string) {
    try {
      await fetch(`/api/v1/notifications/${notifId}`, { method: "PATCH" });
      setLocalRead((prev) => new Set(Array.from(prev).concat(notifId)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // silent
    }
  }

  function isUnread(n: NotificationItem): boolean {
    return !n.isRead && !localRead.has(n.id);
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Bell className="h-6 w-6 text-muted-foreground" />
            Notifications
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {total} total &middot;{" "}
            <span className={unreadCount > 0 ? "text-primary font-medium" : "text-muted-foreground"}>
              {unreadCount} unread
            </span>
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            disabled={markingAll}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary bg-primary/5 hover:bg-primary/10 border border-primary/20 rounded-lg transition-colors disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" />
            {markingAll ? "Marking..." : "Mark all read"}
          </button>
        )}
      </div>

      {/* Notification list */}
      {initialNotifications.length === 0 ? (
        <div className="bg-white rounded-lg border border-dashed border-border p-12 text-center">
          <Inbox className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">No notifications yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {initialNotifications.map((notif) => {
            const cfg = TYPE_CONFIG[notif.type] ?? TYPE_CONFIG.SYSTEM;
            const IconComponent = cfg.icon;
            const unread = isUnread(notif);

            return (
              <div
                key={notif.id}
                onClick={() => unread && markOneRead(notif.id)}
                className={`flex gap-4 p-4 rounded-lg border transition-colors ${
                  unread
                    ? "bg-primary/5 border-l-2 border-primary border-t-border border-r-border border-b-border cursor-pointer hover:bg-primary/10"
                    : "bg-white border-border hover:bg-muted/30 cursor-default"
                }`}
              >
                {/* Icon */}
                <div className={`shrink-0 w-10 h-10 rounded-lg bg-muted/50 flex items-center justify-center ${cfg.iconColor}`}>
                  <IconComponent className="h-5 w-5" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`text-sm font-semibold ${unread ? "text-foreground" : "text-foreground/80"}`}>
                      {notif.title}
                    </p>
                    {unread && (
                      <span className="shrink-0 w-2 h-2 bg-primary rounded-full" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{notif.message}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDistanceToNow(parseISO(notif.createdAt), { addSuffix: true })}
                    </span>
                    {notif.senderName && (
                      <span className="text-xs text-muted-foreground">
                        from {notif.senderName}
                      </span>
                    )}
                    <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium">
                      {cfg.label}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {page > 1 ? (
            <a
              href={`?page=${page - 1}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-foreground bg-white border border-border rounded-lg hover:bg-muted/50 transition-colors shadow-sm"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-muted-foreground bg-muted/30 border border-border rounded-lg opacity-50 cursor-not-allowed">
              <ChevronLeft className="h-4 w-4" />
              Previous
            </span>
          )}
          <span className="text-sm text-muted-foreground px-2">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <a
              href={`?page=${page + 1}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-foreground bg-white border border-border rounded-lg hover:bg-muted/50 transition-colors shadow-sm"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-muted-foreground bg-muted/30 border border-border rounded-lg opacity-50 cursor-not-allowed">
              Next
              <ChevronRight className="h-4 w-4" />
            </span>
          )}
        </div>
      )}
    </div>
  );
}
