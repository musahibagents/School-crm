"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const data = [
  { month: "Jan", collected: 245000, pending: 32000 },
  { month: "Feb", collected: 312000, pending: 18000 },
  { month: "Mar", collected: 289000, pending: 45000 },
  { month: "Apr", collected: 356000, pending: 12000 },
  { month: "May", collected: 298000, pending: 28000 },
  { month: "Jun", collected: 334000, pending: 15000 },
];

export default function MonthlyFeeChart() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Monthly Fee Collection</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
            <Tooltip formatter={(value: number) => `₹${value.toLocaleString("en-IN")}`} />
            <Legend />
            <Bar dataKey="collected" name="Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
