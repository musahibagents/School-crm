"use client";

import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

interface LeaveEntry {
  id: string;
  applicantName: string;
  applicantRole: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  isHalfDay?: boolean;
}

interface Props {
  leaves: LeaveEntry[];
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

function isDateInRange(dateStr: string, from: string, to: string): boolean {
  const d = new Date(dateStr).getTime();
  return d >= new Date(from).getTime() && d <= new Date(to).getTime();
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function LeaveCalendar({ leaves }: Props) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  function prevMonth() {
    if (month === 0) {
      setMonth(11);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
    setSelectedDate(null);
  }

  function nextMonth() {
    if (month === 11) {
      setMonth(0);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
    setSelectedDate(null);
  }

  // Build leave count per day
  const leaveCounts = useMemo(() => {
    const counts: Record<string, LeaveEntry[]> = {};
    const daysInMonth = getDaysInMonth(year, month);

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const onLeave = leaves.filter((l) => isDateInRange(dateStr, l.fromDate, l.toDate));
      if (onLeave.length > 0) {
        counts[dateStr] = onLeave;
      }
    }
    return counts;
  }, [leaves, year, month]);

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  const selectedLeaves = selectedDate ? (leaveCounts[selectedDate] ?? []) : [];

  function getColorClass(count: number): string {
    if (count === 0) return "bg-green-50 text-green-700 hover:bg-green-100";
    if (count <= 2) return "bg-amber-50 text-amber-700 hover:bg-amber-100";
    return "bg-red-50 text-red-700 hover:bg-red-100";
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg">Leave Calendar</CardTitle>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={prevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium min-w-[140px] text-center">
            {MONTH_NAMES[month]} {year}
          </span>
          <Button variant="outline" size="icon" onClick={nextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div key={day} className="text-center text-xs font-medium text-muted-foreground py-1">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-1">
          {/* Empty cells for days before the 1st */}
          {Array.from({ length: firstDay }).map((_, i) => (
            <div key={`empty-${i}`} className="h-12" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const count = leaveCounts[dateStr]?.length ?? 0;
            const isSelected = selectedDate === dateStr;
            const isToday =
              day === today.getDate() &&
              month === today.getMonth() &&
              year === today.getFullYear();

            return (
              <button
                key={day}
                onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                className={`h-12 rounded-md text-sm font-medium flex flex-col items-center justify-center transition-colors border ${
                  isSelected
                    ? "ring-2 ring-primary border-primary"
                    : "border-transparent"
                } ${getColorClass(count)} ${isToday ? "ring-1 ring-zinc-400" : ""}`}
              >
                <span>{day}</span>
                {count > 0 && (
                  <span className="text-[10px] leading-none">{count} off</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected date detail */}
        {selectedDate && (
          <div className="mt-4 border rounded-md p-3">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold">
                {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </h4>
              <Button variant="ghost" size="icon" onClick={() => setSelectedDate(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            {selectedLeaves.length === 0 ? (
              <p className="text-sm text-muted-foreground">No staff on leave.</p>
            ) : (
              <div className="space-y-2">
                {selectedLeaves.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between text-sm border-b last:border-0 pb-1"
                  >
                    <div>
                      <span className="font-medium">{l.applicantName}</span>
                      <span className="text-muted-foreground ml-1">
                        ({l.applicantRole.toLowerCase()})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {l.leaveType}
                      </Badge>
                      {l.isHalfDay && (
                        <Badge variant="secondary" className="text-xs">
                          Half Day
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Legend */}
        <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <div className="h-3 w-3 rounded bg-green-100 border border-green-200" />
            <span>0 on leave</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="h-3 w-3 rounded bg-amber-100 border border-amber-200" />
            <span>1-2 on leave</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="h-3 w-3 rounded bg-red-100 border border-red-200" />
            <span>3+ on leave</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
