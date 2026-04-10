"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface ExamMark {
  examName: string;
  examType: string;
  subjectName: string;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
}

interface TrendDataPoint {
  examName: string;
  [subject: string]: number | string;
}

interface MarksTrendChartProps {
  marks: ExamMark[];
}

const COLORS = [
  "#2563eb",
  "#16a34a",
  "#dc2626",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#65a30d",
];

export function MarksTrendChart({ marks }: MarksTrendChartProps) {
  if (marks.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
        No marks data to display
      </div>
    );
  }

  // Get unique subjects and exams
  const subjects = Array.from(new Set(marks.map((m) => m.subjectName)));
  const exams = Array.from(
    new Map(marks.map((m) => [m.examName, m.examName])).keys()
  );

  // Build chart data: one data point per exam, one key per subject
  const chartData: TrendDataPoint[] = exams.map((examName) => {
    const point: TrendDataPoint = { examName };
    for (const subject of subjects) {
      const mark = marks.find(
        (m) => m.examName === examName && m.subjectName === subject
      );
      if (mark) {
        point[subject] = mark.percentage;
      }
    }
    return point;
  });

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart
        data={chartData}
        margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
        <XAxis
          dataKey="examName"
          tick={{ fontSize: 11, fill: "#6b7280" }}
          tickLine={false}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 11, fill: "#6b7280" }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          contentStyle={{
            borderRadius: "8px",
            border: "1px solid #e5e7eb",
            boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
            fontSize: "12px",
          }}
          formatter={(value: number) => [`${value.toFixed(1)}%`, undefined]}
        />
        <Legend
          wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
        />
        {subjects.map((subject, index) => (
          <Line
            key={subject}
            type="monotone"
            dataKey={subject}
            stroke={COLORS[index % COLORS.length]}
            strokeWidth={2}
            dot={{ r: 4, fill: COLORS[index % COLORS.length] }}
            activeDot={{ r: 6 }}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
