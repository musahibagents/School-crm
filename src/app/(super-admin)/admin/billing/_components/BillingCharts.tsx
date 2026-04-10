"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TierSlice {
  name: string;
  value: number;
  color: string;
  revenue: number;
}

interface MonthlyMRR {
  month: string;
  mrr: number;
}

interface BillingChartsProps {
  tierPieData: TierSlice[];
  monthlyMRRData: MonthlyMRR[];
}

const fmtINR = (v: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(v);

function PieTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; payload: TierSlice }>;
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="bg-white border rounded-lg shadow-md p-3 text-sm">
      <p className="font-semibold text-foreground">{d.name}</p>
      <p className="text-muted-foreground mt-0.5">
        {d.value} school{d.value !== 1 ? "s" : ""}
      </p>
      <p className="text-muted-foreground mt-0.5">{fmtINR(d.payload.revenue)}/mo</p>
    </div>
  );
}

function BarTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border rounded-lg shadow-md p-3 text-sm">
      {label && <p className="font-semibold text-foreground mb-1">{label}</p>}
      <p className="text-primary">{fmtINR(payload[0].value)}</p>
    </div>
  );
}

const axisStyle = { fontSize: 11, fill: "#9ca3af" };

export default function BillingCharts({
  tierPieData,
  monthlyMRRData,
}: BillingChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Subscription Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Subscription Distribution
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tierPieData.length === 0 ? (
            <EmptyChart message="No subscriptions yet" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={tierPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                  label={({ name, percent }) =>
                    `${name} ${(percent * 100).toFixed(0)}%`
                  }
                  labelLine={false}
                >
                  {tierPieData.map((entry, index) => (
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

      {/* Revenue Trend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Revenue Trend — Last 6 Months
          </CardTitle>
        </CardHeader>
        <CardContent>
          {monthlyMRRData.every((d) => d.mrr === 0) ? (
            <EmptyChart message="No revenue data yet" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={monthlyMRRData}
                margin={{ top: 4, right: 8, left: 10, bottom: 4 }}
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
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  content={<BarTooltip />}
                  cursor={{ fill: "#f3f4f6" }}
                />
                <Bar
                  dataKey="mrr"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={48}
                  name="MRR"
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
    <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm">
      {message}
    </div>
  );
}
