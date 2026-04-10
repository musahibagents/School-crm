"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bell } from "lucide-react";

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  channels: string[];
  createdAt: string;
}

interface Props {
  notifications: Notification[];
}

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function NotificationList({ notifications }: Props) {
  const [items, setItems] = useState(notifications);

  async function markAsRead(id: string) {
    const item = items.find((n) => n.id === id);
    if (!item || item.isRead) return;

    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );

    await fetch(`/api/v1/notifications/${id}/read`, { method: "PATCH" });
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Bell className="h-12 w-12 mb-4 opacity-30" />
          <p className="text-lg font-medium">No notifications yet</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0 divide-y">
        {items.map((n) => (
          <button
            key={n.id}
            onClick={() => markAsRead(n.id)}
            className={`w-full text-left px-4 py-3 transition-colors hover:bg-muted/50 ${
              n.isRead
                ? "bg-muted/30"
                : "bg-white border-l-4 border-l-primary"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm ${
                    n.isRead ? "font-normal" : "font-medium"
                  }`}
                >
                  {n.title}
                </p>
                <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">
                  {n.message}
                </p>
                <div className="flex items-center gap-2 mt-1.5">
                  {n.channels.map((ch) => (
                    <Badge
                      key={ch}
                      variant="secondary"
                      className="text-[10px] px-1.5 py-0"
                    >
                      {ch}
                    </Badge>
                  ))}
                </div>
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                {timeAgo(new Date(n.createdAt))}
              </span>
            </div>
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
