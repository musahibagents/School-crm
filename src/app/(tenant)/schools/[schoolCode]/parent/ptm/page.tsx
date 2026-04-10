"use client";

import { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { Users, CalendarCheck, CheckCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface PTMSession {
  id: string;
  title: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  venue: string | null;
  status: string;
  classId: string;
  className: string;
  studentName: string;
  studentId: string;
}

interface PTMMeeting {
  id: string;
  sessionId: string;
  sessionTitle: string;
  studentName: string;
  slotTime: string;
  scheduledDate: string;
  venue: string | null;
  status: string;
}

const SLOT_DURATION = 15;

function generateSlots(startTime: string, endTime: string): string[] {
  const slots: string[] = [];
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  let cur = sh * 60 + sm;
  const end = eh * 60 + em;
  while (cur + SLOT_DURATION <= end) {
    const h = Math.floor(cur / 60);
    const m = cur % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    cur += SLOT_DURATION;
  }
  return slots;
}

const STATUS_BADGE: Record<string, string> = {
  CONFIRMED: "bg-green-100 text-green-800",
  ATTENDED: "bg-blue-100 text-blue-800",
  NO_SHOW: "bg-red-100 text-red-800",
};

export default function PTMPage() {
  const [tab, setTab] = useState<"available" | "bookings">("available");
  const [sessions, setSessions] = useState<PTMSession[]>([]);
  const [bookings, setBookings] = useState<PTMMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingState, setBookingState] = useState<{
    sessionId: string;
    studentId: string;
    selectedSlot: string | null;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    try {
      const [sessRes, bookRes] = await Promise.all([
        fetch("/api/v1/ptm"),
        fetch("/api/v1/ptm/meetings"),
      ]);
      if (sessRes.ok) setSessions((await sessRes.json()).sessions ?? []);
      if (bookRes.ok) setBookings((await bookRes.json()).meetings ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const bookSlot = async () => {
    if (!bookingState?.selectedSlot || !bookingState.sessionId) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/v1/ptm/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: bookingState.sessionId,
          studentId: bookingState.studentId,
          slotTime: bookingState.selectedSlot,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? "Booking failed");
      }
      setBookingState(null);
      await fetchData();
      setTab("bookings");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Booking failed");
    } finally {
      setSubmitting(false);
    }
  };

  const bookedSessionIds = new Set(bookings.map((b) => b.sessionId));

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
        <div>
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72 mt-2" />
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-3">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-4 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Page Header ─────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Parent-Teacher Meetings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Book your slot for upcoming PTM sessions
        </p>
      </div>

      {/* ── Tabs ─────────────────────────────────────── */}
      <Card className="overflow-hidden">
        <div className="flex gap-0 border-b border-border px-4">
          {(["available", "bookings"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors",
                tab === t
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {t === "available"
                ? "Available Sessions"
                : `My Bookings${bookings.length > 0 ? ` (${bookings.length})` : ""}`}
            </button>
          ))}
        </div>

        {/* ── Available Sessions ──────────────────────── */}
        {tab === "available" && (
          <div className="divide-y divide-border">
            {sessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
                  <Users className="h-6 w-6 text-muted-foreground" />
                </div>
                <h3 className="text-base font-semibold text-foreground">No Sessions Available</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  No PTM sessions scheduled for your children&apos;s classes. Check back later.
                </p>
              </div>
            ) : (
              sessions.map((session) => {
                const alreadyBooked = bookedSessionIds.has(session.id);
                const slots = generateSlots(session.startTime, session.endTime);
                const isExpanded =
                  bookingState?.sessionId === session.id &&
                  bookingState?.studentId === session.studentId;

                return (
                  <div key={`${session.id}-${session.studentId}`}>
                    <div className="px-5 py-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="text-base font-semibold text-foreground">{session.title}</h3>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            For <span className="font-medium text-foreground">{session.studentName}</span>
                            {" · "}{session.className}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(session.scheduledDate), "EEEE, d MMMM yyyy")} ·{" "}
                            {session.startTime} – {session.endTime}
                            {session.venue ? ` · ${session.venue}` : ""}
                          </p>
                        </div>
                        {alreadyBooked ? (
                          <Badge className="bg-green-100 text-green-800">
                            <CheckCircle className="h-3.5 w-3.5 mr-1" />
                            Booked
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant={isExpanded ? "outline" : "default"}
                            onClick={() =>
                              setBookingState(
                                isExpanded
                                  ? null
                                  : { sessionId: session.id, studentId: session.studentId, selectedSlot: null }
                              )
                            }
                          >
                            {isExpanded ? "Cancel" : "Book Slot"}
                          </Button>
                        )}
                      </div>
                    </div>

                    {isExpanded && !alreadyBooked && (
                      <div className="border-t border-border px-5 py-4 bg-muted/30 space-y-3">
                        <p className="text-sm font-medium text-foreground">Select a time slot:</p>
                        <div className="flex flex-wrap gap-2">
                          {slots.map((slot) => (
                            <Button
                              key={slot}
                              size="sm"
                              variant={bookingState?.selectedSlot === slot ? "default" : "outline"}
                              onClick={() =>
                                setBookingState((prev) =>
                                  prev ? { ...prev, selectedSlot: slot } : null
                                )
                              }
                            >
                              {slot}
                            </Button>
                          ))}
                        </div>
                        {error && <p className="text-sm text-destructive">{error}</p>}
                        <Button
                          onClick={bookSlot}
                          disabled={!bookingState?.selectedSlot || submitting}
                        >
                          {submitting ? "Booking..." : "Confirm Booking"}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ── My Bookings ────────────────────────────── */}
        {tab === "bookings" && (
          <div className="divide-y divide-border">
            {bookings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center mb-4">
                  <CalendarCheck className="h-6 w-6 text-muted-foreground" />
                </div>
                <h3 className="text-base font-semibold text-foreground">No Bookings Yet</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  You haven&apos;t booked any PTM slots yet.
                </p>
              </div>
            ) : (
              bookings.map((b) => (
                <div key={b.id} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-base font-semibold text-foreground">{b.sessionTitle}</h3>
                      <p className="text-sm text-muted-foreground">{b.studentName}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(b.scheduledDate), "EEEE, d MMMM yyyy")} at {b.slotTime}
                        {b.venue ? ` · ${b.venue}` : ""}
                      </p>
                    </div>
                    <Badge className={STATUS_BADGE[b.status] ?? "bg-zinc-100 text-zinc-600"}>
                      {b.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
