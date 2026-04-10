"use client";

import { useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// ─── Types ───────────────────────────────────────────────────────────────────

interface ClassData {
  id: string;
  name: string;
  numericGrade: number;
  academicYearId: string;
  sections: { id: string; name: string }[];
}

interface SubjectData {
  id: string;
  name: string;
  code: string;
  classId: string;
}

interface StaffData {
  id: string;
  name: string;
  designation: string;
}

interface AcademicYearData {
  id: string;
  name: string;
  isCurrent: boolean;
}

interface SlotData {
  subjectId: string;
  staffProfileId: string;
  startTime: string;
  endTime: string;
  room: string;
}

interface TimetableEditorProps {
  classes: ClassData[];
  subjects: SubjectData[];
  staffProfiles: StaffData[];
  academicYears: AcademicYearData[];
  schoolCode: string;
  tenantId: string;
  branchId: string;
}

type SlotKey = `${DayOfWeek}-${number}`;

const DAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;
type DayOfWeek = (typeof DAYS)[number];

const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
};

const DEFAULT_PERIODS = 8;

const DEFAULT_TIMES: { start: string; end: string }[] = [
  { start: "08:00", end: "08:45" },
  { start: "08:45", end: "09:30" },
  { start: "09:30", end: "10:15" },
  { start: "10:30", end: "11:15" },
  { start: "11:15", end: "12:00" },
  { start: "12:00", end: "12:45" },
  { start: "13:30", end: "14:15" },
  { start: "14:15", end: "15:00" },
];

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

// ─── Component ───────────────────────────────────────────────────────────────

export default function TimetableEditor({
  classes,
  subjects,
  staffProfiles,
  academicYears,
  schoolCode,
  tenantId,
  branchId,
}: TimetableEditorProps) {
  // Selection state
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState(
    () => academicYears.find((ay) => ay.isCurrent)?.id ?? ""
  );

  // Grid state
  const [slots, setSlots] = useState<Record<SlotKey, SlotData>>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  // Edit state
  const [editingCell, setEditingCell] = useState<SlotKey | null>(null);
  const [editForm, setEditForm] = useState<SlotData>({
    subjectId: "",
    staffProfileId: "",
    startTime: "",
    endTime: "",
    room: "",
  });

  // Conflicts and feedback
  const [conflicts, setConflicts] = useState<
    Array<{ dayOfWeek: string; periodNumber: number; message: string }>
  >([]);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const today = getTodayDayName();

  // Derived data
  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const availableSections = selectedClass?.sections ?? [];

  // Filter classes by selected academic year
  const filteredClasses = useMemo(
    () =>
      selectedAcademicYearId
        ? classes.filter((c) => c.academicYearId === selectedAcademicYearId)
        : classes,
    [classes, selectedAcademicYearId]
  );

  // Filter subjects by selected class
  const classSubjects = useMemo(
    () => subjects.filter((s) => s.classId === selectedClassId),
    [subjects, selectedClassId]
  );

  // Build conflict lookup for fast cell highlighting
  const conflictKeys = useMemo(() => {
    const set = new Set<SlotKey>();
    for (const c of conflicts) {
      set.add(`${c.dayOfWeek}-${c.periodNumber}` as SlotKey);
    }
    return set;
  }, [conflicts]);

  // ─── Handlers ────────────────────────────────────────────────────────

  const handleLoad = useCallback(async () => {
    if (!selectedClassId || !selectedAcademicYearId) return;

    setIsLoading(true);
    setConflicts([]);
    setStatusMessage(null);
    setEditingCell(null);

    try {
      const params = new URLSearchParams({
        tenantId,
        classId: selectedClassId,
        academicYearId: selectedAcademicYearId,
      });
      if (selectedSectionId) {
        params.set("sectionId", selectedSectionId);
      }

      const res = await fetch(`/api/v1/timetable?${params.toString()}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to load timetable");
      }

      const data = await res.json();
      const newSlots: Record<SlotKey, SlotData> = {};

      for (const slot of data.slots) {
        const key = `${slot.dayOfWeek}-${slot.periodNumber}` as SlotKey;
        newSlots[key] = {
          subjectId: slot.subjectId ?? slot.subject?.id ?? "",
          staffProfileId: slot.staffProfileId ?? "",
          startTime: slot.startTime ?? "",
          endTime: slot.endTime ?? "",
          room: slot.room ?? "",
        };
      }

      setSlots(newSlots);
      setIsLoaded(true);
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load timetable",
      });
    } finally {
      setIsLoading(false);
    }
  }, [selectedClassId, selectedSectionId, selectedAcademicYearId, tenantId]);

  const handleCellClick = useCallback(
    (day: DayOfWeek, period: number) => {
      const key: SlotKey = `${day}-${period}`;
      if (editingCell === key) {
        setEditingCell(null);
        return;
      }

      const existing = slots[key];
      const defaultTime = DEFAULT_TIMES[period - 1] ?? {
        start: "08:00",
        end: "08:45",
      };

      setEditForm({
        subjectId: existing?.subjectId ?? "",
        staffProfileId: existing?.staffProfileId ?? "",
        startTime: existing?.startTime ?? defaultTime.start,
        endTime: existing?.endTime ?? defaultTime.end,
        room: existing?.room ?? "",
      });
      setEditingCell(key);
    },
    [editingCell, slots]
  );

  const handleSaveCell = useCallback(() => {
    if (!editingCell) return;

    if (!editForm.subjectId) {
      // If no subject selected, remove the slot
      setSlots((prev) => {
        const next = { ...prev };
        delete next[editingCell];
        return next;
      });
    } else {
      setSlots((prev) => ({
        ...prev,
        [editingCell]: { ...editForm },
      }));
    }

    setEditingCell(null);
    setConflicts([]);
  }, [editingCell, editForm]);

  const handleClearCell = useCallback(() => {
    if (!editingCell) return;
    setSlots((prev) => {
      const next = { ...prev };
      delete next[editingCell];
      return next;
    });
    setEditingCell(null);
    setConflicts([]);
  }, [editingCell]);

  const handleCheckConflicts = useCallback(async () => {
    const slotEntries = Object.entries(slots);
    if (slotEntries.length === 0) {
      setStatusMessage({ type: "error", text: "No slots to check. Add some periods first." });
      return;
    }

    setIsChecking(true);
    setStatusMessage(null);

    try {
      const slotsPayload = slotEntries.map(([key, slot]) => {
        const [dayOfWeek, periodStr] = key.split("-");
        return {
          dayOfWeek,
          periodNumber: parseInt(periodStr!, 10),
          staffProfileId: slot.staffProfileId || null,
          classId: selectedClassId,
          sectionId: selectedSectionId || undefined,
        };
      });

      const res = await fetch("/api/v1/timetable/conflicts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          academicYearId: selectedAcademicYearId,
          slots: slotsPayload,
          excludeClassId: selectedClassId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Failed to check conflicts");
      }

      if (data.conflicts.length === 0) {
        setConflicts([]);
        setStatusMessage({ type: "success", text: "No conflicts found. Ready to save!" });
      } else {
        // Parse conflict strings into structured data for cell highlighting
        const parsedConflicts: Array<{
          dayOfWeek: string;
          periodNumber: number;
          message: string;
        }> = [];

        // The API returns an array of strings — map them back to slots
        for (const conflictMsg of data.conflicts as string[]) {
          // Try to match conflicts to specific slots
          for (const [key, slot] of Object.entries(slots)) {
            const [day, periodStr] = key.split("-");
            if (
              slot.staffProfileId &&
              conflictMsg.includes(day!) &&
              conflictMsg.includes(`Period ${periodStr}`)
            ) {
              parsedConflicts.push({
                dayOfWeek: day!,
                periodNumber: parseInt(periodStr!, 10),
                message: conflictMsg,
              });
            }
          }
          // If no match found, add it as a general conflict
          if (!parsedConflicts.some((pc) => pc.message === conflictMsg)) {
            parsedConflicts.push({
              dayOfWeek: "",
              periodNumber: 0,
              message: conflictMsg,
            });
          }
        }

        setConflicts(parsedConflicts);
        setStatusMessage({
          type: "error",
          text: `${data.conflicts.length} conflict(s) found. Review and fix before saving.`,
        });
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to check conflicts",
      });
    } finally {
      setIsChecking(false);
    }
  }, [slots, selectedClassId, selectedSectionId, selectedAcademicYearId, tenantId]);

  const handleSave = useCallback(async () => {
    const slotEntries = Object.entries(slots);
    if (slotEntries.length === 0) {
      setStatusMessage({ type: "error", text: "No slots to save. Add some periods first." });
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);

    try {
      const slotsPayload = slotEntries.map(([key, slot]) => {
        const [dayOfWeek, periodStr] = key.split("-");
        return {
          dayOfWeek,
          periodNumber: parseInt(periodStr!, 10),
          subjectId: slot.subjectId,
          staffProfileId: slot.staffProfileId || null,
          startTime: slot.startTime,
          endTime: slot.endTime,
          room: slot.room || undefined,
        };
      });

      const res = await fetch("/api/v1/timetable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          branchId,
          classId: selectedClassId,
          sectionId: selectedSectionId || undefined,
          academicYearId: selectedAcademicYearId,
          effectiveFrom: new Date().toISOString(),
          slots: slotsPayload,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : JSON.stringify(data.error)
        );
      }

      setConflicts([]);
      setStatusMessage({
        type: "success",
        text: `Timetable saved successfully! ${data.created} slot(s) created.`,
      });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save timetable",
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    slots,
    tenantId,
    branchId,
    selectedClassId,
    selectedSectionId,
    selectedAcademicYearId,
  ]);

  // Helper: get display info for a slot
  const getSlotDisplay = useCallback(
    (slot: SlotData) => {
      const subject = classSubjects.find((s) => s.id === slot.subjectId);
      const staff = staffProfiles.find((s) => s.id === slot.staffProfileId);
      return {
        subjectName: subject?.name ?? "Unknown",
        subjectCode: subject?.code ?? "",
        teacherName: staff?.name ?? (slot.staffProfileId ? "Unknown" : "No teacher"),
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room,
      };
    },
    [classSubjects, staffProfiles]
  );

  // ─── Render ──────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Top selection bar */}
      <div className="bg-white rounded-xl border p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          {/* Academic Year */}
          <div>
            <Label className="text-xs font-medium text-gray-500 mb-1 block">
              Academic Year
            </Label>
            <Select
              value={selectedAcademicYearId}
              onValueChange={(val) => {
                setSelectedAcademicYearId(val);
                setSelectedClassId("");
                setSelectedSectionId("");
                setIsLoaded(false);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select year" />
              </SelectTrigger>
              <SelectContent>
                {academicYears.map((ay) => (
                  <SelectItem key={ay.id} value={ay.id}>
                    {ay.name} {ay.isCurrent ? "(Current)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Class */}
          <div>
            <Label className="text-xs font-medium text-gray-500 mb-1 block">
              Class
            </Label>
            <Select
              value={selectedClassId}
              onValueChange={(val) => {
                setSelectedClassId(val);
                setSelectedSectionId("");
                setIsLoaded(false);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {filteredClasses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Section */}
          <div>
            <Label className="text-xs font-medium text-gray-500 mb-1 block">
              Section
            </Label>
            <Select
              value={selectedSectionId}
              onValueChange={(val) => {
                setSelectedSectionId(val);
                setIsLoaded(false);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="All sections" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Sections</SelectItem>
                {availableSections.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    Section {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Load button */}
          <div className="lg:col-span-2 flex gap-2">
            <Button
              onClick={handleLoad}
              disabled={!selectedClassId || !selectedAcademicYearId || isLoading}
              className="flex-1"
            >
              {isLoading ? "Loading..." : "Load Timetable"}
            </Button>
          </div>
        </div>
      </div>

      {/* Status message */}
      {statusMessage && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium ${
            statusMessage.type === "success"
              ? "bg-green-50 text-green-800 border border-green-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Conflict warnings */}
      {conflicts.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-red-800 mb-2">
            Conflicts Detected
          </h3>
          <ul className="space-y-1">
            {conflicts.map((c, i) => (
              <li key={i} className="text-sm text-red-700 flex items-start gap-2">
                <span className="text-red-500 mt-0.5 shrink-0">!</span>
                {c.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Timetable grid */}
      {isLoaded && (
        <>
          <div className="bg-white rounded-xl border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[800px]">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-20">
                      Period
                    </th>
                    {DAYS.map((day) => (
                      <th
                        key={day}
                        className={`text-center px-2 py-3 text-xs font-semibold uppercase tracking-wide ${
                          day === today
                            ? "bg-blue-50 text-blue-700"
                            : "text-gray-500"
                        }`}
                      >
                        {DAY_LABELS[day]}
                        {day === today && (
                          <span className="ml-1 text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded-full">
                            Today
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {Array.from({ length: DEFAULT_PERIODS }, (_, i) => i + 1).map(
                    (period) => (
                      <tr key={period} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 font-medium text-gray-700">
                          <div>P{period}</div>
                          <div className="text-xs text-gray-400">
                            {DEFAULT_TIMES[period - 1]?.start ?? ""}
                          </div>
                        </td>
                        {DAYS.map((day) => {
                          const key: SlotKey = `${day}-${period}`;
                          const slot = slots[key];
                          const hasConflict = conflictKeys.has(key);
                          const isEditing = editingCell === key;

                          return (
                            <td
                              key={day}
                              className={`px-2 py-2 align-top relative ${
                                day === today ? "bg-blue-50/30" : ""
                              }`}
                            >
                              {isEditing ? (
                                /* Inline edit form */
                                <div className="bg-white border-2 border-blue-400 rounded-lg p-3 shadow-lg space-y-2 min-w-[200px] z-10 relative">
                                  <div>
                                    <Label className="text-xs text-gray-500">
                                      Subject
                                    </Label>
                                    <Select
                                      value={editForm.subjectId}
                                      onValueChange={(val) =>
                                        setEditForm((f) => ({
                                          ...f,
                                          subjectId: val,
                                        }))
                                      }
                                    >
                                      <SelectTrigger className="h-8 text-xs">
                                        <SelectValue placeholder="Select subject" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {classSubjects.map((s) => (
                                          <SelectItem key={s.id} value={s.id}>
                                            {s.name} ({s.code})
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div>
                                    <Label className="text-xs text-gray-500">
                                      Teacher
                                    </Label>
                                    <Select
                                      value={editForm.staffProfileId || "__none__"}
                                      onValueChange={(val) =>
                                        setEditForm((f) => ({
                                          ...f,
                                          staffProfileId:
                                            val === "__none__" ? "" : val,
                                        }))
                                      }
                                    >
                                      <SelectTrigger className="h-8 text-xs">
                                        <SelectValue placeholder="Select teacher" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="__none__">
                                          No teacher
                                        </SelectItem>
                                        {staffProfiles.map((sp) => (
                                          <SelectItem key={sp.id} value={sp.id}>
                                            {sp.name}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <Label className="text-xs text-gray-500">
                                        Start
                                      </Label>
                                      <Input
                                        type="time"
                                        value={editForm.startTime}
                                        onChange={(e) =>
                                          setEditForm((f) => ({
                                            ...f,
                                            startTime: e.target.value,
                                          }))
                                        }
                                        className="h-8 text-xs"
                                      />
                                    </div>
                                    <div>
                                      <Label className="text-xs text-gray-500">
                                        End
                                      </Label>
                                      <Input
                                        type="time"
                                        value={editForm.endTime}
                                        onChange={(e) =>
                                          setEditForm((f) => ({
                                            ...f,
                                            endTime: e.target.value,
                                          }))
                                        }
                                        className="h-8 text-xs"
                                      />
                                    </div>
                                  </div>

                                  <div>
                                    <Label className="text-xs text-gray-500">
                                      Room (optional)
                                    </Label>
                                    <Input
                                      value={editForm.room}
                                      onChange={(e) =>
                                        setEditForm((f) => ({
                                          ...f,
                                          room: e.target.value,
                                        }))
                                      }
                                      placeholder="e.g. 201"
                                      className="h-8 text-xs"
                                    />
                                  </div>

                                  <div className="flex gap-1 pt-1">
                                    <Button
                                      size="sm"
                                      onClick={handleSaveCell}
                                      className="flex-1 h-7 text-xs"
                                    >
                                      Apply
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={handleClearCell}
                                      className="h-7 text-xs text-red-600 hover:text-red-700"
                                    >
                                      Clear
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setEditingCell(null)}
                                      className="h-7 text-xs"
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                </div>
                              ) : slot ? (
                                /* Filled cell */
                                <button
                                  onClick={() => handleCellClick(day, period)}
                                  className={`w-full text-left rounded-lg p-2 text-xs transition-colors cursor-pointer ${
                                    hasConflict
                                      ? "bg-red-50 border-2 border-red-400 hover:bg-red-100"
                                      : "bg-blue-50 border border-blue-100 hover:bg-blue-100"
                                  }`}
                                >
                                  {hasConflict && (
                                    <span className="text-red-500 text-[10px] font-bold float-right">
                                      !!
                                    </span>
                                  )}
                                  {(() => {
                                    const display = getSlotDisplay(slot);
                                    return (
                                      <>
                                        <div className="font-semibold text-gray-800 truncate">
                                          {display.subjectName}
                                        </div>
                                        <div className="text-gray-500 truncate">
                                          {display.teacherName}
                                        </div>
                                        <div className="text-gray-400">
                                          {display.startTime}-{display.endTime}
                                        </div>
                                        {display.room && (
                                          <div className="text-gray-400">
                                            Room {display.room}
                                          </div>
                                        )}
                                      </>
                                    );
                                  })()}
                                </button>
                              ) : (
                                /* Empty cell */
                                <button
                                  onClick={() => handleCellClick(day, period)}
                                  className="w-full h-full min-h-[60px] border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center text-gray-300 hover:border-blue-300 hover:text-blue-400 hover:bg-blue-50/30 transition-colors cursor-pointer"
                                >
                                  <svg
                                    className="w-5 h-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M12 4v16m8-8H4"
                                    />
                                  </svg>
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            {/* Legend */}
            <div className="border-t px-4 py-3 bg-gray-50 flex items-center gap-6 text-xs text-gray-500">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-blue-100 border border-blue-200" />
                Assigned period
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded border-2 border-dashed border-gray-300" />
                Empty — click to add
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-red-100 border-2 border-red-400" />
                Conflict detected
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={handleCheckConflicts}
              disabled={isChecking || Object.keys(slots).length === 0}
            >
              {isChecking ? "Checking..." : "Check Conflicts"}
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving || Object.keys(slots).length === 0}
            >
              {isSaving ? "Saving..." : "Save Timetable"}
            </Button>
            <div className="flex-1" />
            <Badge variant="outline" className="text-gray-500 self-center">
              {Object.keys(slots).length} period(s) assigned
            </Badge>
          </div>
        </>
      )}

      {/* Empty state before loading */}
      {!isLoaded && !isLoading && (
        <div className="bg-gray-50 border border-dashed border-gray-300 rounded-xl p-12 text-center">
          <p className="text-gray-500 text-sm">
            Select a class, section, and academic year above, then click
            &quot;Load Timetable&quot; to begin editing.
          </p>
        </div>
      )}
    </div>
  );
}
