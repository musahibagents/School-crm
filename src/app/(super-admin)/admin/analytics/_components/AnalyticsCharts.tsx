"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TierPieDatum {
  name: string;
  value: number;
  color: string;
}

interface MonthlySignupDatum {
  month: string;
  signups: number;
}

interface StudentGrowthDatum {
  month: string;
  students: number;
}

interface RevenueDatum {
  month: string;
  revenue: number;
}

interface Props {
  tierPieData: TierPieDatum[];
  monthlySignupData: MonthlySignupDatum[];
  studentGrowthData: StudentGrowthDatum[];
  revenueData: RevenueDatum[];
}

function SimpleTooltip({
  active,
  payload,
  label,
  unit,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name?: string }>;
  label?: string;
  unit?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border rounded-lg shadow-md p-3 text-sm">
      {label && <p className="font-semibold text-foreground mb-1">{label}</p>}
      <p className="text-primary">
        {payload[0].value.toLocaleString("en-IN")}
        {unit ? ` ${unit}` : ""}
      </p>
    </div>
  );
}

function PieTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number }>;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border rounded-lg shadow-md p-3 text-sm">
      <p className="font-semibold text-foreground">{payload[0].name}</p>
      <p className="text-muted-foreground mt-0.5">
        {payload[0].value} school{payload[0].value !== 1 ? "s" : ""}
      </p>
    </div>
  );
}

const axisStyle = { fontSize: 11, fill: "#9ca3af" };

export default function AnalyticsCharts({
  tierPieData,
  monthlySignupData,
  studentGrowthData,
  revenueData,
}: Props) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Student Growth — Line Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Student Growth (Monthly)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {studentGrowthData.every((d) => d.students === 0) ? (
            <EmptyChart message="No student data" />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart
                data={studentGrowthData}
                margin={{ top: 4, right: 16, left: -10, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f3f4f6"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={axisStyle}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={axisStyle}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<SimpleTooltip unit="students" />} />
                <Line
                  type="monotone"
                  dataKey="students"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#6366f1", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                  name="Students"
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Revenue Trend — Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Revenue Trend
          </CardTitle>
        </CardHeader>
        <CardContent>
          {revenueData.every((d) => d.revenue === 0) ? (
            <EmptyChart message="No revenue data" />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={revenueData}
                margin={{ top: 4, right: 8, left: -10, bottom: 4 }}
              >
                <XAxis
                  dataKey="month"
                  tick={axisStyle}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={axisStyle}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  content={<SimpleTooltip unit="INR" />}
                  cursor={{ fill: "#f3f4f6" }}
                />
                <Bar
                  dataKey="revenue"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                  name="Revenue"
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Plan Distribution — Pie/Donut Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Plan Distribution
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tierPieData.every((d) => d.value === 0) ? (
            <EmptyChart message="No subscription data" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={tierPieData.filter((d) => d.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                  label={({ name, percent }) =>
                    `${name} ${(percent * 100).toFixed(0)}%`
                  }
                  labelLine={false}
                >
                  {tierPieData
                    .filter((d) => d.value > 0)
                    .map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: 12 }}
                  iconType="circle"
                  iconSize={8}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* New School Signups — Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            New School Signups (Last 12 Months)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {monthlySignupData.every((d) => d.signups === 0) ? (
            <EmptyChart message="No signups in this period" />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={monthlySignupData}
                margin={{ top: 4, right: 8, left: -10, bottom: 4 }}
              >
                <XAxis
                  dataKey="month"
                  tick={axisStyle}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={axisStyle}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  content={<SimpleTooltip unit="school(s)" />}
                  cursor={{ fill: "#f3f4f6" }}
                />
                <Bar
                  dataKey="signups"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                  name="New Schools"
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="h-[240px] flex items-center justify-center text-muted-foreground text-sm">
      {message}
    </div>
  );
}
