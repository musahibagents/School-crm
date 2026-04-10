"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface AttendanceDataPoint {
  day: string;
  present: number;
}

interface RevenueDataPoint {
  month: string;
  collected: number;
  pending: number;
}

const DEFAULT_ATTENDANCE: AttendanceDataPoint[] = [
  { day: "Mon", present: 0 },
  { day: "Tue", present: 0 },
  { day: "Wed", present: 0 },
  { day: "Thu", present: 0 },
  { day: "Fri", present: 0 },
  { day: "Sat", present: 0 },
];

const DEFAULT_REVENUE: RevenueDataPoint[] = [];

export function AttendanceChart({ data }: { data?: AttendanceDataPoint[] }) {
  const chartData = data && data.length > 0 ? data : DEFAULT_ATTENDANCE;

  return (
    <div className="h-[300px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="colorPresent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
              <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
            dy={10}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "rgba(0,0,0,0.8)",
              borderRadius: "12px",
              border: "1px solid rgba(255,255,255,0.2)",
              color: "#fff"
            }}
            itemStyle={{ color: "hsl(var(--primary))" }}
          />
          <Area
            type="monotone"
            dataKey="present"
            stroke="hsl(var(--primary))"
            strokeWidth={3}
            fillOpacity={1}
            fill="url(#colorPresent)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RevenueChart({ data }: { data?: RevenueDataPoint[] }) {
  const chartData = data && data.length > 0 ? data : DEFAULT_REVENUE;

  if (chartData.length === 0) {
    return (
      <div className="h-[300px] w-full mt-4 flex items-center justify-center">
        <p className="text-sm text-muted-foreground">No fee data available yet</p>
      </div>
    );
  }

  return (
    <div className="h-[300px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barSize={32}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
            dy={10}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.05)" }}
            contentStyle={{
              backgroundColor: "rgba(0,0,0,0.8)",
              borderRadius: "12px",
              border: "1px solid rgba(255,255,255,0.2)",
              color: "#fff"
            }}
          />
          <Bar dataKey="collected" name="Collected" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
          <Bar dataKey="pending" name="Pending" fill="hsl(var(--destructive))" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
