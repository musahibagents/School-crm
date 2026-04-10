"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface Props {
  classes: ClassOption[];
}

export default function StudentFilters({ classes }: Props) {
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

  const selectedClassId = searchParams.get("class") ?? "";
  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const sections = selectedClass?.sections ?? [];

  const selectClass = "rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-[240px] max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search by name, admission no, roll no, parent name..."
          defaultValue={searchParams.get("search") ?? ""}
          onChange={(e) => update({ search: e.target.value })}
          className="pl-9"
        />
      </div>
      <select
        value={selectedClassId}
        onChange={(e) => update({ class: e.target.value, section: "" })}
        className={selectClass}
      >
        <option value="">All Classes</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      {sections.length > 0 && (
        <select
          value={searchParams.get("section") ?? ""}
          onChange={(e) => update({ section: e.target.value })}
          className={selectClass}
        >
          <option value="">All Sections</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      )}
      <select
        defaultValue={searchParams.get("gender") ?? ""}
        onChange={(e) => update({ gender: e.target.value })}
        className={selectClass}
      >
        <option value="">All Genders</option>
        <option value="MALE">Male</option>
        <option value="FEMALE">Female</option>
        <option value="OTHER">Other</option>
      </select>
      <select
        defaultValue={searchParams.get("status") ?? ""}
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
