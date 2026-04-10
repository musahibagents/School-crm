"use client";

import { cn } from "@/lib/utils";

type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "HOLIDAY" | "MEDICAL_LEAVE";

interface AttendanceDay {
  date: string; // "YYYY-MM-DD"
  status: AttendanceStatus;
}

interface Holiday {
  date: string; // "YYYY-MM-DD"
  name: string;
}

interface AttendanceCalendarProps {
  month: number; // 1-12
  year: number;
  attendances: AttendanceDay[];
  holidays: Holiday[];
}

const STATUS_STYLES: Record<AttendanceStatus, string> = {
  PRESENT: "bg-green-500 text-white",
  ABSENT: "bg-red-500 text-white",
  LATE: "bg-yellow-400 text-white",
  HALF_DAY: "bg-orange-400 text-white",
  HOLIDAY: "bg-purple-400 text-white",
  MEDICAL_LEAVE: "bg-blue-400 text-white",
};

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
  HALF_DAY: "Half Day",
  HOLIDAY: "Holiday",
  MEDICAL_LEAVE: "Medical Leave",
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function AttendanceCalendar({
  month,
  year,
  attendances,
  holidays,
}: AttendanceCalendarProps) {
  // Build lookup maps
  const attendanceMap = new Map<string, AttendanceStatus>();
  for (const a of attendances) {
    attendanceMap.set(a.date, a.status);
  }

  const holidayMap = new Map<string, string>();
  for (const h of holidays) {
    holidayMap.set(h.date, h.name);
  }

  // Calendar grid
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const daysInMonth = lastDay.getDate();
  const startDayOfWeek = firstDay.getDay(); // 0 = Sunday

  // Build cells
  const cells: Array<{
    day: number | null;
    dateStr: string | null;
    isWeekend: boolean;
  }> = [];

  // Leading empty cells
  for (let i = 0; i < startDayOfWeek; i++) {
    cells.push({ day: null, dateStr: null, isWeekend: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month - 1, d);
    const dayOfWeek = date.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ day: d, dateStr, isWeekend });
  }

  function getDotStyle(dateStr: string, isWeekend: boolean): string {
    if (attendanceMap.has(dateStr)) {
      return STATUS_STYLES[attendanceMap.get(dateStr)!];
    }
    if (holidayMap.has(dateStr)) {
      return "bg-purple-400 text-white";
    }
    if (isWeekend) {
      return "bg-gray-100 text-gray-400";
    }
    return "bg-white text-gray-700 border border-gray-200";
  }

  function getTooltip(dateStr: string, isWeekend: boolean): string {
    if (attendanceMap.has(dateStr)) {
      return STATUS_LABELS[attendanceMap.get(dateStr)!];
    }
    if (holidayMap.has(dateStr)) {
      return holidayMap.get(dateStr)!;
    }
    if (isWeekend) return "Weekend";
    return "";
  }

  return (
    <div>
      {/* Day headers */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {DAY_NAMES.map((d) => (
          <div
            key={d}
            className="text-center text-xs font-medium text-gray-500 py-1"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Calendar cells */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, i) => {
          if (!cell.day || !cell.dateStr) {
            return <div key={`empty-${i}`} />;
          }
          const dotStyle = getDotStyle(cell.dateStr, cell.isWeekend);
          const tooltip = getTooltip(cell.dateStr, cell.isWeekend);
          return (
            <div
              key={cell.dateStr}
              title={tooltip || undefined}
              className={cn(
                "aspect-square flex items-center justify-center rounded-full text-xs font-medium cursor-default select-none transition-transform hover:scale-110",
                dotStyle
              )}
            >
              {cell.day}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-3">
        {(
          [
            ["PRESENT", "Present"],
            ["ABSENT", "Absent"],
            ["LATE", "Late"],
            ["HALF_DAY", "Half Day"],
            ["MEDICAL_LEAVE", "Medical Leave"],
          ] as [AttendanceStatus, string][]
        ).map(([status, label]) => (
          <div key={status} className="flex items-center gap-1.5">
            <span
              className={cn(
                "inline-block w-3 h-3 rounded-full",
                STATUS_STYLES[status]
              )}
            />
            <span className="text-xs text-gray-600">{label}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-full bg-gray-100" />
          <span className="text-xs text-gray-600">Weekend</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-full bg-purple-400" />
          <span className="text-xs text-gray-600">Holiday</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-full bg-white border border-gray-200" />
          <span className="text-xs text-gray-600">No data</span>
        </div>
      </div>
    </div>
  );
}
