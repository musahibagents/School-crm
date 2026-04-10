"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import TimetableGrid, { type TimetableSlot } from "./TimetableGrid";
import { BookOpen } from "lucide-react";
import Link from "next/link";

interface ClassData {
  id: string;
  name: string;
  numericGrade: number;
  sections: { id: string; name: string }[];
}

interface TimetableFiltersProps {
  classes: ClassData[];
  schoolCode: string;
  tenantId: string;
}

export default function TimetableFilters({
  classes,
  schoolCode,
  tenantId,
}: TimetableFiltersProps) {
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const sections = selectedClass?.sections ?? [];

  const fetchSlots = useCallback(async () => {
    if (!selectedClassId) return;

    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        tenantId,
        classId: selectedClassId,
      });
      if (selectedSectionId) {
        params.set("sectionId", selectedSectionId);
      }

      const res = await fetch(`/api/v1/timetable?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch timetable");

      const data = await res.json();
      setSlots(
        (data.slots ?? []).map((s: any) => ({
          id: s.id,
          dayOfWeek: s.dayOfWeek,
          periodNumber: s.periodNumber,
          startTime: s.startTime ?? "",
          room: s.room,
          isAdditionalClass: s.isAdditionalClass ?? false,
          subject: s.subject ?? { name: "Unknown" },
          class: s.class ?? { name: "" },
          section: s.section ?? null,
        }))
      );
      setHasLoaded(true);
    } catch {
      setSlots([]);
      setHasLoaded(true);
    } finally {
      setIsLoading(false);
    }
  }, [selectedClassId, selectedSectionId, tenantId]);

  useEffect(() => {
    if (selectedClassId) {
      fetchSlots();
    } else {
      setSlots([]);
      setHasLoaded(false);
    }
  }, [selectedClassId, selectedSectionId, fetchSlots]);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white rounded-lg border border-border shadow-sm p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
          <div>
            <Label className="text-xs font-medium text-muted-foreground mb-1 block">
              Class
            </Label>
            <Select
              value={selectedClassId}
              onValueChange={(val) => {
                setSelectedClassId(val);
                setSelectedSectionId("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs font-medium text-muted-foreground mb-1 block">
              Section
            </Label>
            <Select
              value={selectedSectionId}
              onValueChange={setSelectedSectionId}
              disabled={!selectedClassId}
            >
              <SelectTrigger>
                <SelectValue placeholder="All sections" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Sections</SelectItem>
                {sections.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    Section {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="text-center py-8 text-sm text-muted-foreground">
          Loading timetable...
        </div>
      )}

      {/* Grid or empty state */}
      {!isLoading && hasLoaded && slots.length > 0 && (
        <TimetableGrid slots={slots} />
      )}

      {!isLoading && hasLoaded && slots.length === 0 && (
        <div className="bg-white rounded-lg border border-border shadow-sm p-12 text-center">
          <div className="flex justify-center mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted">
              <BookOpen className="h-6 w-6 text-muted-foreground" />
            </div>
          </div>
          <p className="text-sm font-medium text-foreground">
            No timetable configured yet.
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            <Link
              href={`/schools/${schoolCode}/timetable/manage`}
              className="text-primary hover:underline"
            >
              Manage timetable
            </Link>{" "}
            to set up the schedule.
          </p>
        </div>
      )}

      {!isLoading && !hasLoaded && (
        <div className="bg-muted/50 border border-dashed border-border rounded-lg p-12 text-center">
          <p className="text-sm text-muted-foreground">
            Select a class above to view the timetable.
          </p>
        </div>
      )}
    </div>
  );
}
