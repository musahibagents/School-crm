"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface Props {
  departments: string[];
}

export default function StaffFilters({ departments }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const createQueryString = useCallback(
    (params: Record<string, string>) => {
      const current = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(params)) {
        if (value) {
          current.set(key, value);
        } else {
          current.delete(key);
        }
      }
      current.delete("page");
      return current.toString();
    },
    [searchParams]
  );

  function update(params: Record<string, string>) {
    const qs = createQueryString(params);
    router.push(`${pathname}?${qs}`);
  }

  const selectClass =
    "rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-[240px] max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search by name, employee code, phone..."
          defaultValue={searchParams.get("search") ?? ""}
          onChange={(e) => update({ search: e.target.value })}
          className="pl-9"
        />
      </div>
      <select
        value={searchParams.get("role") ?? ""}
        onChange={(e) => update({ role: e.target.value })}
        className={selectClass}
      >
        <option value="">All Roles</option>
        <option value="PROFESSOR">Professor</option>
        <option value="SUPPORT_STAFF">Support Staff</option>
      </select>
      {departments.length > 0 && (
        <select
          value={searchParams.get("department") ?? ""}
          onChange={(e) => update({ department: e.target.value })}
          className={selectClass}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      )}
      <select
        value={searchParams.get("designation") ?? ""}
        onChange={(e) => update({ designation: e.target.value })}
        className={selectClass}
      >
        <option value="">All Designations</option>
        <option value="Principal">Principal</option>
        <option value="Vice Principal">Vice Principal</option>
        <option value="HOD">HOD</option>
        <option value="Senior Teacher">Senior Teacher</option>
        <option value="Teacher">Teacher</option>
        <option value="Librarian">Librarian</option>
        <option value="Accountant">Accountant</option>
        <option value="Clerk">Clerk</option>
        <option value="Peon">Peon</option>
      </select>
      <select
        value={searchParams.get("status") ?? ""}
        onChange={(e) => update({ status: e.target.value })}
        className={selectClass}
      >
        <option value="">All Status</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>
    </div>
  );
}
