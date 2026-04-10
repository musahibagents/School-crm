"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

interface Props {
  currentMonth: number;
  currentYear: number;
  schoolCode: string;
}

export default function SalaryFilters({ currentMonth, currentYear, schoolCode }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const currentYearNow = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYearNow - i);

  function navigate(month: number, year: number) {
    startTransition(() => {
      router.push(`/schools/${schoolCode}/finance/salary?month=${month}&year=${year}`);
    });
  }

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <select
        value={currentMonth}
        onChange={(e) => navigate(parseInt(e.target.value), currentYear)}
        className="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
      >
        {MONTHS.map((m, i) => (
          <option key={i + 1} value={i + 1}>{m}</option>
        ))}
      </select>
      <select
        value={currentYear}
        onChange={(e) => navigate(currentMonth, parseInt(e.target.value))}
        className="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
      >
        {yearOptions.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
      {isPending && <span className="text-xs text-muted-foreground">Loading...</span>}
    </div>
  );
}
