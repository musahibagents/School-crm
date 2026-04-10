"use client";

import { useEffect, useState } from "react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, addMonths, subMonths, isSameDay, isSameMonth } from "date-fns";

interface Holiday {
  id: string;
  name: string;
  date: string;
  type: string;
  isRecurring: boolean;
  description: string | null;
}

interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  allDay: boolean;
  type: string;
  color: string | null;
}

const HOLIDAY_TYPES = [
  { id: "NATIONAL", label: "National" },
  { id: "REGIONAL", label: "Regional" },
  { id: "SCHOOL", label: "School" },
  { id: "EXAM", label: "Exam" },
  { id: "FUNCTION", label: "Function" },
  { id: "HALF_DAY", label: "Half Day" },
];

const EVENT_TYPES = [
  { id: "EXAM", label: "Exam" },
  { id: "PTM", label: "PTM" },
  { id: "HOLIDAY", label: "Holiday" },
  { id: "SPORTS", label: "Sports" },
  { id: "CULTURAL", label: "Cultural" },
  { id: "ACADEMIC", label: "Academic" },
  { id: "DEADLINE", label: "Deadline" },
  { id: "ONLINE_CLASS", label: "Online Class" },
  { id: "OTHER", label: "Other" },
];

const TYPE_COLORS: Record<string, string> = {
  NATIONAL: "bg-red-500",
  REGIONAL: "bg-red-400",
  SCHOOL: "bg-red-300",
  HOLIDAY: "bg-red-500",
  EXAM: "bg-orange-500",
  FUNCTION: "bg-pink-500",
  HALF_DAY: "bg-yellow-500",
  PTM: "bg-blue-500",
  SPORTS: "bg-green-500",
  CULTURAL: "bg-purple-500",
  ACADEMIC: "bg-blue-400",
  DEADLINE: "bg-red-400",
  ONLINE_CLASS: "bg-cyan-500",
  OTHER: "bg-gray-400",
};

const BADGE_COLORS: Record<string, string> = {
  NATIONAL: "bg-red-100 text-red-700",
  REGIONAL: "bg-orange-100 text-orange-700",
  SCHOOL: "bg-blue-100 text-blue-700",
  EXAM: "bg-purple-100 text-purple-700",
  FUNCTION: "bg-pink-100 text-pink-700",
  HALF_DAY: "bg-yellow-100 text-yellow-700",
};

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [tab, setTab] = useState<"calendar" | "holidays">("calendar");

  // Holiday form
  const [hForm, setHForm] = useState({ name: "", date: "", type: "SCHOOL" as string, description: "", isRecurring: false });
  const [editingHolidayId, setEditingHolidayId] = useState<string | null>(null);

  // Event form
  const [eForm, setEForm] = useState({ title: "", startDate: "", endDate: "", type: "OTHER" as string, description: "", allDay: true });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const monthStr = format(currentMonth, "yyyy-MM");

  async function fetchData() {
    setLoading(true);
    const [hRes, eRes] = await Promise.all([
      fetch(`/api/v1/holidays?year=${currentMonth.getFullYear()}`),
      fetch(`/api/v1/calendar?month=${monthStr}`),
    ]);
    if (hRes.ok) {
      const d = await hRes.json() as { holidays: Holiday[] };
      setHolidays(d.holidays);
    }
    if (eRes.ok) {
      const d = await eRes.json() as { events: CalendarEvent[]; holidays: Holiday[] };
      setEvents(d.events);
    }
    setLoading(false);
  }

  useEffect(() => { void fetchData(); }, [monthStr]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPad = getDay(monthStart); // 0=Sun

  function getHolidaysForDay(day: Date) {
    return holidays.filter((h) => isSameDay(new Date(h.date), day));
  }
  function getEventsForDay(day: Date) {
    return events.filter((e) => isSameDay(new Date(e.startDate), day));
  }

  function openAddHoliday(date?: Date) {
    setHForm({ name: "", date: date ? format(date, "yyyy-MM-dd") : "", type: "SCHOOL", description: "", isRecurring: false });
    setEditingHolidayId(null);
    setError("");
    setShowHolidayModal(true);
  }

  function openEditHoliday(h: Holiday) {
    setHForm({ name: h.name, date: h.date.slice(0, 10), type: h.type, description: h.description ?? "", isRecurring: h.isRecurring });
    setEditingHolidayId(h.id);
    setError("");
    setShowHolidayModal(true);
  }

  function openAddEvent(date?: Date) {
    setEForm({ title: "", startDate: date ? format(date, "yyyy-MM-dd") : "", endDate: "", type: "OTHER", description: "", allDay: true });
    setError("");
    setShowEventModal(true);
  }

  async function saveHoliday(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const url = editingHolidayId ? `/api/v1/holidays?id=${editingHolidayId}` : "/api/v1/holidays";
    const method = editingHolidayId ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(hForm) });
    if (res.ok) {
      setShowHolidayModal(false);
      await fetchData();
    } else {
      const d = await res.json() as { error?: string };
      setError(d.error ?? "Failed to save");
    }
    setSaving(false);
  }

  async function deleteHoliday(id: string) {
    if (!confirm("Delete this holiday?")) return;
    await fetch(`/api/v1/holidays?id=${id}`, { method: "DELETE" });
    await fetchData();
  }

  async function saveEvent(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/v1/calendar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(eForm) });
    if (res.ok) {
      setShowEventModal(false);
      await fetchData();
    } else {
      const d = await res.json() as { error?: string };
      setError(d.error ?? "Failed to save");
    }
    setSaving(false);
  }

  async function deleteEvent(id: string) {
    if (!confirm("Delete this event?")) return;
    await fetch(`/api/v1/calendar?id=${id}`, { method: "DELETE" });
    await fetchData();
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Calendar & Holidays</h1>
          <p className="text-sm text-gray-500 mt-1">School calendar, holidays, and events</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => openAddHoliday()} className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700">+ Holiday</button>
          <button onClick={() => openAddEvent()} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">+ Event</button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        <button onClick={() => setTab("calendar")} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === "calendar" ? "bg-white text-foreground shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>Calendar View</button>
        <button onClick={() => setTab("holidays")} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === "holidays" ? "bg-white text-foreground shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>Holidays List</button>
      </div>

      {tab === "calendar" && (
        <>
          {/* Month navigation */}
          <div className="flex items-center justify-between bg-white border rounded-xl px-4 py-3">
            <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="text-gray-600 hover:text-foreground font-medium text-sm">&larr; Previous</button>
            <h2 className="text-lg font-semibold text-foreground">{format(currentMonth, "MMMM yyyy")}</h2>
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="text-gray-600 hover:text-foreground font-medium text-sm">Next &rarr;</button>
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap gap-3 bg-white border rounded-xl px-4 py-3">
            {[
              { label: "Holiday", color: "bg-red-500" },
              { label: "Exam", color: "bg-orange-500" },
              { label: "PTM", color: "bg-blue-500" },
              { label: "Sports", color: "bg-green-500" },
              { label: "Cultural", color: "bg-purple-500" },
              { label: "Academic", color: "bg-blue-400" },
              { label: "Other", color: "bg-gray-400" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span className={`w-3 h-3 rounded-full ${item.color}`} />
                <span className="text-xs text-gray-600 font-medium">{item.label}</span>
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          {loading ? (
            <div className="bg-white border rounded-xl p-8 animate-pulse h-96" />
          ) : (
            <div className="bg-white border rounded-xl overflow-hidden">
              <div className="grid grid-cols-7 bg-gray-50 border-b">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d} className="px-2 py-3 text-center text-xs font-medium text-gray-500">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {Array.from({ length: startPad }).map((_, i) => <div key={`pad-${i}`} className="min-h-[100px] border-b border-r bg-gray-50/50" />)}
                {days.map((day) => {
                  const dayHolidays = getHolidaysForDay(day);
                  const dayEvents = getEventsForDay(day);
                  const isToday = isSameDay(day, new Date());
                  return (
                    <div
                      key={day.toISOString()}
                      className={`min-h-[100px] border-b border-r p-1.5 cursor-pointer hover:bg-blue-50/50 transition-colors ${isToday ? "bg-blue-50" : ""}`}
                      onClick={() => { setSelectedDate(day); openAddEvent(day); }}
                    >
                      <span className={`text-xs font-medium inline-flex items-center justify-center w-6 h-6 rounded-full ${isToday ? "bg-blue-600 text-white" : dayHolidays.length > 0 ? "text-red-600" : "text-gray-700"}`}>
                        {format(day, "d")}
                      </span>
                      <div className="mt-1 space-y-0.5">
                        {dayHolidays.map((h) => (
                          <div key={h.id} className="text-[10px] px-1 py-0.5 rounded bg-red-100 text-red-700 truncate" title={h.name} onClick={(e) => { e.stopPropagation(); openEditHoliday(h); }}>
                            {h.name}
                          </div>
                        ))}
                        {dayEvents.map((ev) => (
                          <div key={ev.id} className={`text-[10px] px-1 py-0.5 rounded text-white truncate ${TYPE_COLORS[ev.type] ?? "bg-gray-400"}`} title={ev.title} onClick={(e) => { e.stopPropagation(); }}>
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {tab === "holidays" && (
        <div className="bg-white border rounded-xl overflow-hidden">
          {holidays.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-lg font-medium">No holidays added yet</p>
              <p className="text-sm mt-1">Add holidays to show them on the calendar</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Holiday</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Recurring</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {holidays.map((h) => (
                  <tr key={h.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{h.name}</p>
                      {h.description && <p className="text-xs text-gray-500 mt-0.5">{h.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{format(new Date(h.date), "d MMM yyyy, EEEE")}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${BADGE_COLORS[h.type] ?? "bg-gray-100 text-gray-600"}`}>
                        {h.type.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{h.isRecurring ? "Yes" : "No"}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => openEditHoliday(h)} className="text-blue-600 hover:text-blue-800 font-medium mr-3">Edit</button>
                      <button onClick={() => deleteHoliday(h.id)} className="text-red-500 hover:text-red-700 font-medium">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Holiday Modal */}
      {showHolidayModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <h2 className="text-lg font-semibold mb-4">{editingHolidayId ? "Edit Holiday" : "Add Holiday"}</h2>
            <form onSubmit={saveHoliday} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Holiday Name *</label>
                <input type="text" required value={hForm.name} onChange={(e) => setHForm({ ...hForm, name: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. Republic Day" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                  <input type="date" required value={hForm.date} onChange={(e) => setHForm({ ...hForm, date: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
                  <select value={hForm.type} onChange={(e) => setHForm({ ...hForm, type: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {HOLIDAY_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <input type="text" value={hForm.description} onChange={(e) => setHForm({ ...hForm, description: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={hForm.isRecurring} onChange={(e) => setHForm({ ...hForm, isRecurring: e.target.checked })} className="w-4 h-4 rounded border-gray-300" />
                <span className="text-sm text-gray-700">Recurring every year</span>
              </label>
              {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowHolidayModal(false)} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50">{saving ? "Saving..." : editingHolidayId ? "Update" : "Add Holiday"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Event Modal */}
      {showEventModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <h2 className="text-lg font-semibold mb-4">Add Event</h2>
            <form onSubmit={saveEvent} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Event Title *</label>
                <input type="text" required value={eForm.title} onChange={(e) => setEForm({ ...eForm, title: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. Annual Sports Day" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Date *</label>
                  <input type="date" required value={eForm.startDate} onChange={(e) => setEForm({ ...eForm, startDate: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                  <input type="date" value={eForm.endDate} onChange={(e) => setEForm({ ...eForm, endDate: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
                <select value={eForm.type} onChange={(e) => setEForm({ ...eForm, type: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {EVENT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea value={eForm.description} onChange={(e) => setEForm({ ...eForm, description: e.target.value })} rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowEventModal(false)} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">{saving ? "Saving..." : "Add Event"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
