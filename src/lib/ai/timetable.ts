import { anthropic, AI_MODEL } from "./client";

export interface TimetableConstraints {
  schoolName: string;
  branchName: string;
  workingDays: string[]; // ["MONDAY","TUESDAY",...]
  periodsPerDay: number;
  periodDurationMins: number;
  schoolStartTime: string; // "08:00"
  classes: Array<{
    classId: string;
    className: string;
    sectionName: string;
    subjects: Array<{
      subjectId: string;
      subjectName: string;
      periodsPerWeek: number;
      teacherId: string;
      teacherName: string;
      requiresLab: boolean;
      labPeriods?: number; // consecutive periods needed for lab
    }>;
  }>;
  preferences?: {
    mathScienceInMorning?: boolean;
    sportsInLastPeriod?: boolean;
    noTeacherBackToBack?: boolean;
  };
}

export interface TimetableSlot {
  classId: string;
  sectionName: string;
  dayOfWeek: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  isLab: boolean;
}

export interface GeneratedTimetable {
  slots: TimetableSlot[];
  conflicts: string[];
  warnings: string[];
}

export async function generateTimetable(
  constraints: TimetableConstraints
): Promise<GeneratedTimetable> {
  const classMatrix = constraints.classes
    .map(
      (c) =>
        `Class ${c.className}-${c.sectionName}:\n` +
        c.subjects
          .map(
            (s) =>
              `  - ${s.subjectName}: ${s.periodsPerWeek} periods/week, Teacher: ${s.teacherName}${s.requiresLab ? ` (lab: ${s.labPeriods ?? 2} consecutive periods)` : ""}`
          )
          .join("\n")
    )
    .join("\n\n");

  const message = await anthropic.messages.create({
    model: AI_MODEL,
    max_tokens: 8000,
    messages: [
      {
        role: "user",
        content: `You are an expert school timetable scheduler. Create a complete weekly timetable.

School: ${constraints.schoolName} — ${constraints.branchName}
Working Days: ${constraints.workingDays.join(", ")}
Periods per day: ${constraints.periodsPerDay}
Period duration: ${constraints.periodDurationMins} minutes
School start: ${constraints.schoolStartTime}

Classes and their subject requirements:
${classMatrix}

Rules:
1. A teacher can only teach one class at a time (no double-booking)
2. Lab subjects need ${constraints.preferences?.mathScienceInMorning ? "2 consecutive" : "consecutive"} periods
${constraints.preferences?.mathScienceInMorning ? "3. Math and Science preferred in first 3 periods" : ""}
${constraints.preferences?.sportsInLastPeriod ? "4. PT/Sports should be in last period of the day" : ""}
${constraints.preferences?.noTeacherBackToBack ? "5. Avoid giving a teacher more than 2 consecutive classes" : ""}

Return valid JSON with this exact structure:
{
  "slots": [
    {
      "classId": "string",
      "sectionName": "string",
      "dayOfWeek": "MONDAY|TUESDAY|...",
      "periodNumber": 1,
      "startTime": "09:00",
      "endTime": "09:45",
      "subjectId": "string",
      "subjectName": "string",
      "teacherId": "string",
      "teacherName": "string",
      "isLab": false
    }
  ],
  "conflicts": ["description of any unsolvable conflicts"],
  "warnings": ["non-critical issues to review"]
}

Return ONLY the JSON. No markdown.`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") throw new Error("Unexpected AI response");

  try {
    return JSON.parse(content.text) as GeneratedTimetable;
  } catch {
    throw new Error("AI returned invalid JSON for timetable");
  }
}

/**
 * Find substitute teachers for a given date when a teacher is on leave.
 * Returns suggested substitutions in priority order.
 */
export async function findSubstituteTeachers(params: {
  absentTeacherName: string;
  absentSlots: Array<{
    className: string;
    subjectName: string;
    dayOfWeek: string;
    period: number;
    time: string;
  }>;
  availableTeachers: Array<{
    teacherId: string;
    teacherName: string;
    subjects: string[];
    freeSlots: Array<{ dayOfWeek: string; period: number }>;
  }>;
}): Promise<
  Array<{
    slotIndex: number;
    teacherId: string;
    teacherName: string;
    reason: string;
  }>
> {
  if (params.availableTeachers.length === 0) return [];

  const message = await anthropic.messages.create({
    model: AI_MODEL,
    max_tokens: 1000,
    messages: [
      {
        role: "user",
        content: `Match substitute teachers for absent teacher: ${params.absentTeacherName}

Slots needing coverage:
${params.absentSlots
  .map((s, i) => `${i}. ${s.dayOfWeek} Period ${s.period} (${s.time}) — ${s.className}, ${s.subjectName}`)
  .join("\n")}

Available free teachers:
${params.availableTeachers
  .map(
    (t) =>
      `- ${t.teacherName} (${t.subjects.join(", ")}): free in periods ${t.freeSlots
        .map((f) => `${f.dayOfWeek} P${f.period}`)
        .join(", ")}`
  )
  .join("\n")}

Prioritize: same subject first, then adjacent subjects, then any available teacher.
Return JSON array:
[{"slotIndex": 0, "teacherId": "...", "teacherName": "...", "reason": "..."}]
Return ONLY JSON.`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") return [];
  try {
    return JSON.parse(content.text) as Array<{
      slotIndex: number;
      teacherId: string;
      teacherName: string;
      reason: string;
    }>;
  } catch {
    return [];
  }
}
