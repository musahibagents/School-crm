"use client";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;
type DayOfWeek = (typeof DAYS)[number];

const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
};

const PASTEL_COLORS = [
  "bg-blue-50 border-blue-200",
  "bg-green-50 border-green-200",
  "bg-purple-50 border-purple-200",
  "bg-amber-50 border-amber-200",
  "bg-pink-50 border-pink-200",
  "bg-cyan-50 border-cyan-200",
];

function hashSubjectColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PASTEL_COLORS[Math.abs(hash) % PASTEL_COLORS.length]!;
}

function getTodayDayName(): DayOfWeek {
  const map: Record<number, DayOfWeek> = {
    1: "MONDAY",
    2: "TUESDAY",
    3: "WEDNESDAY",
    4: "THURSDAY",
    5: "FRIDAY",
    6: "SATURDAY",
  };
  return map[new Date().getDay()] ?? "MONDAY";
}

export interface TimetableSlot {
  id: string;
  dayOfWeek: string;
  periodNumber: number;
  startTime: string;
  room?: string | null;
  isAdditionalClass?: boolean;
  subject: { name: string; code?: string };
  class: { name: string };
  section?: { name: string } | null;
}

interface TimetableGridProps {
  slots: TimetableSlot[];
}

export default function TimetableGrid({ slots }: TimetableGridProps) {
  const today = getTodayDayName();
  const maxPeriod = Math.max(...slots.map((s) => s.periodNumber), 8);

  // Build grid: period -> day -> slots
  const grid: Record<number, Record<DayOfWeek, TimetableSlot[]>> = {};
  for (let p = 1; p <= maxPeriod; p++) {
    grid[p] = {} as Record<DayOfWeek, TimetableSlot[]>;
    for (const day of DAYS) {
      grid[p]![day] = [];
    }
  }
  for (const slot of slots) {
    const day = slot.dayOfWeek as DayOfWeek;
    if (grid[slot.periodNumber]?.[day]) {
      grid[slot.periodNumber]![day]!.push(slot);
    }
  }

  // Period start times from data
  const periodTimes: Record<number, string> = {};
  for (const slot of slots) {
    if (!periodTimes[slot.periodNumber]) {
      periodTimes[slot.periodNumber] = slot.startTime;
    }
  }

  return (
    <div className="bg-white rounded-lg border border-border shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[700px]">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide w-24">
                Period
              </th>
              {DAYS.map((day) => (
                <th
                  key={day}
                  className={`text-center px-3 py-3 text-xs font-semibold uppercase tracking-wide ${
                    day === today
                      ? "bg-primary/5 text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    {DAY_LABELS[day]}
                    {day === today && (
                      <span className="text-[10px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded font-medium">
                        Today
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: maxPeriod }, (_, i) => i + 1).map((period) => (
              <tr
                key={period}
                className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
              >
                <td className="px-4 py-3 font-medium text-foreground">
                  <div>P{period}</div>
                  {periodTimes[period] && (
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {periodTimes[period]}
                    </div>
                  )}
                </td>
                {DAYS.map((day) => {
                  const daySlots = grid[period]?.[day] ?? [];
                  return (
                    <td
                      key={day}
                      className={`px-3 py-2 align-top border-l border-border ${
                        day === today ? "bg-primary/[0.03]" : ""
                      }`}
                    >
                      {daySlots.length === 0 ? (
                        <div className="min-h-[48px] border-2 border-dashed border-gray-200 rounded-md flex items-center justify-center">
                          <span className="text-muted-foreground/40 text-xs">--</span>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {daySlots.map((slot) => {
                            const colorClass = slot.isAdditionalClass
                              ? "bg-amber-50 border-amber-200"
                              : hashSubjectColor(slot.subject.name);
                            return (
                              <div
                                key={slot.id}
                                className={`rounded-md p-2 text-xs border ${colorClass}`}
                              >
                                <div className="font-semibold text-foreground truncate">
                                  {slot.subject.name}
                                </div>
                                <div className="text-muted-foreground mt-0.5 text-[11px]">
                                  {slot.class.name}
                                  {slot.section ? `-${slot.section.name}` : ""}
                                </div>
                                {slot.room && (
                                  <div className="text-muted-foreground/70 mt-0.5 text-[10px]">
                                    Room {slot.room}
                                  </div>
                                )}
                                {slot.isAdditionalClass && (
                                  <span className="inline-block mt-1 bg-amber-200 text-amber-800 px-1.5 py-0.5 rounded text-[10px] font-medium">
                                    Sub
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div className="border-t border-border px-4 py-3 bg-muted/30 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {PASTEL_COLORS.map((c, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div className={`w-3 h-3 rounded border ${c}`} />
          </div>
        ))}
        <span>Color-coded by subject</span>
        <div className="flex items-center gap-1.5 ml-2">
          <div className="w-3 h-3 rounded bg-amber-100 border border-amber-200" />
          Substitute class
        </div>
      </div>
    </div>
  );
}
