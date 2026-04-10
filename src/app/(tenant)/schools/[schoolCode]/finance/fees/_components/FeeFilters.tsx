"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useState, useTransition } from "react";

interface Props {
  currentSearch: string;
  currentStatus: string;
  schoolCode: string;
}

export default function FeeFilters({ currentSearch, currentStatus, schoolCode }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState(currentSearch);

  function updateFilters(newSearch?: string, newStatus?: string) {
    const params = new URLSearchParams();
    const s = newSearch ?? search;
    const st = newStatus ?? currentStatus;
    if (s) params.set("search", s);
    if (st && st !== "ALL") params.set("status", st);
    startTransition(() => {
      router.push(`/schools/${schoolCode}/finance/fees?${params.toString()}`);
    });
  }

  return (
    <div className="flex items-center gap-4 flex-wrap">
      <div className="relative w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search student or fee type..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            updateFilters(e.target.value, undefined);
          }}
          className="w-full border border-border rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
        />
      </div>
      <select
        value={currentStatus}
        onChange={(e) => updateFilters(undefined, e.target.value)}
        className="border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white"
      >
        <option value="ALL">All Statuses</option>
        <option value="PAID">Paid</option>
        <option value="PENDING">Pending</option>
        <option value="OVERDUE">Overdue</option>
        <option value="PARTIAL">Partial</option>
      </select>
      {isPending && <span className="text-xs text-muted-foreground">Loading...</span>}
    </div>
  );
}
