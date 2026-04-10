import { anthropic, AI_MODEL } from "./client";

export interface StudentPerformanceData {
  studentName: string;
  className: string;
  sectionName: string;
  period: string; // "March 2024" or "Week 12 (Mar 18-22)"
  attendancePercentage: number;
  presentDays: number;
  totalDays: number;
  subjects: Array<{
    name: string;
    marks: number;
    maxMarks: number;
    percentage: number;
    grade: string;
    previousPercentage?: number; // for trend
  }>;
  overallPercentage: number;
  previousOverallPercentage?: number;
  teacherRemarks?: string;
}

export interface StaffPerformanceData {
  staffName: string;
  designation: string;
  period: string;
  workingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  additionalClasses: number;
  subjectsTaught: string[];
  averageStudentPerformance?: number;
  teacherRemarks?: string;
}

/**
 * Generates a parent-friendly student performance report using AI.
 * Tone: positive, encouraging, accessible to non-English-dominant parents.
 */
export async function generateStudentPerformanceReport(
  data: StudentPerformanceData
): Promise<string> {
  const trend =
    data.previousOverallPercentage !== undefined
      ? data.overallPercentage > data.previousOverallPercentage
        ? `improved by ${(data.overallPercentage - data.previousOverallPercentage).toFixed(1)}%`
        : data.overallPercentage < data.previousOverallPercentage
        ? `decreased by ${(data.previousOverallPercentage - data.overallPercentage).toFixed(1)}%`
        : "remained steady"
      : "recorded";

  const subjectsText = data.subjects
    .map((s) => `${s.name}: ${s.marks}/${s.maxMarks} (${s.percentage.toFixed(1)}%, Grade ${s.grade})`)
    .join("\n");

  const message = await anthropic.messages.create({
    model: AI_MODEL,
    max_tokens: 400,
    messages: [
      {
        role: "user",
        content: `Write a student performance report for parents. Keep it to 150-200 words.

Student: ${data.studentName}, Class ${data.className}-${data.sectionName}
Period: ${data.period}

Attendance: ${data.presentDays}/${data.totalDays} days (${data.attendancePercentage.toFixed(1)}%)

Subject Performance:
${subjectsText}

Overall: ${data.overallPercentage.toFixed(1)}% — performance has ${trend} compared to last period.

${data.teacherRemarks ? `Class teacher's observation: ${data.teacherRemarks}` : ""}

Write in simple English that a non-native English speaker can understand.
Be positive and encouraging. Acknowledge strengths first, then areas to improve.
End with one specific actionable suggestion for parents.
Do not use bullet points — write in flowing paragraphs.`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") throw new Error("Unexpected AI response");
  return content.text;
}

/**
 * Generates a monthly staff performance summary for C-Suite.
 */
export async function generateStaffPerformanceReport(
  data: StaffPerformanceData
): Promise<string> {
  const attendanceRate = ((data.presentDays / data.workingDays) * 100).toFixed(1);

  const message = await anthropic.messages.create({
    model: AI_MODEL,
    max_tokens: 300,
    messages: [
      {
        role: "user",
        content: `Generate a brief staff performance summary for school management.

Staff: ${data.staffName} (${data.designation})
Period: ${data.period}
Working Days: ${data.workingDays} | Present: ${data.presentDays} | Absent: ${data.absentDays} | Leave: ${data.leaveDays}
Attendance Rate: ${attendanceRate}%
Additional/Substitute Classes: ${data.additionalClasses}
Subjects: ${data.subjectsTaught.join(", ")}
${data.averageStudentPerformance ? `Average student performance in their classes: ${data.averageStudentPerformance.toFixed(1)}%` : ""}
${data.teacherRemarks ? `Self-remarks: ${data.teacherRemarks}` : ""}

Write a 100-150 word factual summary. Professional tone. Highlight attendance, dedication (extra classes), and student outcomes.`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") throw new Error("Unexpected AI response");
  return content.text;
}
