"use client";

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Banknote,
  BarChart3,
} from "lucide-react";

interface MonthData {
  month: string;
  collected: number;
  outstanding: number;
  salaryExpense: number;
  netPL: number;
}

interface Props {
  chartData: MonthData[];
  totals: { collected: number; salary: number; netPL: number };
}

function formatINR(val: number) {
  return `₹${Math.abs(val).toLocaleString("en-IN")}`;
}

function formatTooltipINR(value: number) {
  return `₹${Number(value).toLocaleString("en-IN")}`;
}

export default function FinanceReportsClient({ chartData, totals }: Props) {
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Finance Reports</h1>
        <p className="text-sm text-muted-foreground mt-1">P&amp;L overview for the last 6 months</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg border border-border shadow-sm p-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-green-50 flex items-center justify-center">
              <IndianRupee className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Fee Collected</p>
              <p className="text-2xl font-bold text-foreground">{formatINR(totals.collected)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Last 6 months</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-border shadow-sm p-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-red-50 flex items-center justify-center">
              <Banknote className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Salary Expense</p>
              <p className="text-2xl font-bold text-foreground">{formatINR(totals.salary)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Approved slips only</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-border shadow-sm p-6">
          <div className="flex items-center gap-3">
            <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${
              totals.netPL >= 0 ? "bg-green-50" : "bg-red-50"
            }`}>
              {totals.netPL >= 0 ? (
                <TrendingUp className="h-5 w-5 text-green-600" />
              ) : (
                <TrendingDown className="h-5 w-5 text-red-600" />
              )}
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Net P&amp;L</p>
              <p className={`text-2xl font-bold ${
                totals.netPL >= 0 ? "text-green-700" : "text-red-700"
              }`}>
                {totals.netPL >= 0 ? "+" : "-"}{formatINR(totals.netPL)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Fee income - Salary expense</p>
            </div>
          </div>
        </div>
      </div>

      {/* Fee Collection Bar Chart */}
      <div className="bg-white rounded-lg border border-border shadow-sm p-6">
        <div className="flex items-center gap-2 mb-5">
          <BarChart3 className="h-5 w-5 text-muted-foreground" />
          <h2 className="font-semibold text-foreground">Monthly Fee Collection vs Outstanding</h2>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis
              tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
              tick={{ fontSize: 11 }}
            />
            <Tooltip formatter={(value: number) => formatTooltipINR(value)} />
            <Legend />
            <Bar dataKey="collected" name="Collected" fill="#22c55e" radius={[4, 4, 0, 0]} />
            <Bar dataKey="outstanding" name="Outstanding" fill="#f87171" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Salary Expense Line Chart */}
      <div className="bg-white rounded-lg border border-border shadow-sm p-6">
        <div className="flex items-center gap-2 mb-5">
          <Banknote className="h-5 w-5 text-muted-foreground" />
          <h2 className="font-semibold text-foreground">Monthly Salary Expense</h2>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis
              tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
              tick={{ fontSize: 11 }}
            />
            <Tooltip formatter={(value: number) => formatTooltipINR(value)} />
            <Legend />
            <Line
              type="monotone"
              dataKey="salaryExpense"
              name="Salary Expense"
              stroke="#6366f1"
              strokeWidth={2}
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Net P&L Line Chart */}
      <div className="bg-white rounded-lg border border-border shadow-sm p-6">
        <div className="flex items-center gap-2 mb-5">
          <TrendingUp className="h-5 w-5 text-muted-foreground" />
          <h2 className="font-semibold text-foreground">Net P&amp;L (Fee Income - Salary)</h2>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis
              tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
              tick={{ fontSize: 11 }}
            />
            <Tooltip formatter={(value: number) => formatTooltipINR(value)} />
            <Legend />
            <ReferenceLine y={0} stroke="#374151" strokeDasharray="4 4" />
            <Line
              type="monotone"
              dataKey="netPL"
              name="Net P&L"
              stroke="#0ea5e9"
              strokeWidth={2}
              dot={(props: { cx: number; cy: number; payload: MonthData }) => (
                <circle
                  key={`dot-${props.payload.month}`}
                  cx={props.cx}
                  cy={props.cy}
                  r={4}
                  fill={props.payload.netPL >= 0 ? "#22c55e" : "#ef4444"}
                  stroke="white"
                  strokeWidth={2}
                />
              )}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Month-by-month Table */}
      <div className="bg-white rounded-lg border border-border shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <h2 className="font-semibold text-foreground">Monthly Breakdown</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Month</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">Collected</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">Outstanding</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">Salary</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">Net P&amp;L</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {chartData.map((row) => (
              <tr key={row.month} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-medium text-foreground">{row.month}</td>
                <td className="px-4 py-3 text-right text-green-700 font-bold">
                  {formatINR(row.collected)}
                </td>
                <td className="px-4 py-3 text-right text-red-600 font-bold">
                  {formatINR(row.outstanding)}
                </td>
                <td className="px-4 py-3 text-right text-primary font-bold">
                  {formatINR(row.salaryExpense)}
                </td>
                <td className={`px-4 py-3 text-right font-bold ${row.netPL >= 0 ? "text-green-700" : "text-red-600"}`}>
                  {row.netPL >= 0 ? "+" : "-"}{formatINR(row.netPL)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
