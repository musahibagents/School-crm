"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface PublicAlumni {
  id: string;
  name: string;
  graduationYear: number;
  currentInstitution: string | null;
  currentCity: string | null;
  linkedInUrl: string | null;
  currentOccupation: string | null;
  initials: string;
}

interface Props {
  schoolCode: string;
  schoolName: string;
  alumni: PublicAlumni[];
  graduationYears: number[];
  total: number;
  page: number;
  totalPages: number;
  currentSearch: string;
  currentYear: number | null;
}

// Random but stable color per person based on name hash
function getAvatarColor(name: string): string {
  const colors = [
    "bg-blue-100 text-blue-700",
    "bg-indigo-100 text-indigo-700",
    "bg-purple-100 text-purple-700",
    "bg-green-100 text-green-700",
    "bg-teal-100 text-teal-700",
    "bg-orange-100 text-orange-700",
    "bg-rose-100 text-rose-700",
    "bg-amber-100 text-amber-700",
  ];
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % colors.length;
  return colors[hash] ?? colors[0]!;
}

export default function DirectoryClient({
  schoolCode,
  schoolName,
  alumni,
  graduationYears,
  total,
  page,
  totalPages,
  currentSearch,
  currentYear,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState(currentSearch);

  function buildUrl(params: { search?: string; year?: number | null; page?: number }) {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.year) q.set("year", String(params.year));
    if (params.page && params.page > 1) q.set("page", String(params.page));
    const str = q.toString();
    return str ? `${pathname}?${str}` : pathname;
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    startTransition(() => {
      router.push(buildUrl({ search, year: currentYear, page: 1 }));
    });
  }

  function handleYearChange(year: number | null) {
    startTransition(() => {
      router.push(buildUrl({ search, year, page: 1 }));
    });
  }

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Header bar */}
      <div className="bg-gradient-to-r from-blue-700 to-indigo-700 text-white py-8 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between flex-wrap gap-4">
          <div>
            <Link
              href={`/alumni/${schoolCode}`}
              className="text-blue-200 text-sm hover:text-white"
            >
              ← Alumni Portal
            </Link>
            <h1 className="text-2xl font-bold mt-1">{schoolName} — Alumni Directory</h1>
            <p className="text-blue-200 text-sm">{total} verified alumni</p>
          </div>
          <Link
            href={`/alumni/${schoolCode}/register`}
            className="px-5 py-2 bg-white text-blue-700 font-semibold rounded-xl hover:bg-blue-50 transition-colors text-sm"
          >
            Register as Alumni
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* Search + Filter */}
        <div className="flex flex-col sm:flex-row gap-4">
          <form onSubmit={handleSearch} className="flex-1 flex gap-2">
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name..."
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={isPending}
            >
              Search
            </Button>
            {(currentSearch || currentYear) && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  startTransition(() => router.push(pathname));
                }}
              >
                Clear
              </Button>
            )}
          </form>

          {/* Year filter */}
          <select
            value={currentYear ?? ""}
            onChange={(e) =>
              handleYearChange(e.target.value ? parseInt(e.target.value, 10) : null)
            }
            className="border border-gray-300 rounded-xl px-4 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-[160px]"
          >
            <option value="">All Years</option>
            {graduationYears.map((y) => (
              <option key={y} value={y}>
                Class of {y}
              </option>
            ))}
          </select>
        </div>

        {/* Results count */}
        {(currentSearch || currentYear) && (
          <p className="text-sm text-gray-500">
            {total} result{total !== 1 ? "s" : ""} found
            {currentSearch && (
              <span>
                {" "}for &ldquo;<strong>{currentSearch}</strong>&rdquo;
              </span>
            )}
            {currentYear && (
              <span>
                {" "}in{" "}
                <strong>Class of {currentYear}</strong>
              </span>
            )}
          </p>
        )}

        {/* Alumni grid */}
        {alumni.length === 0 ? (
          <div className="bg-white border border-dashed border-gray-200 rounded-2xl p-16 text-center">
            <p className="text-gray-400 text-base">No alumni found.</p>
            {(currentSearch || currentYear) && (
              <button
                onClick={() => {
                  setSearch("");
                  startTransition(() => router.push(pathname));
                }}
                className="mt-3 text-sm text-blue-600 hover:text-blue-800"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className={`grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 ${isPending ? "opacity-60" : ""}`}>
            {alumni.map((a) => (
              <div
                key={a.id}
                className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-shadow"
              >
                {/* Initials avatar */}
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-base font-bold mb-3 ${getAvatarColor(
                    a.name
                  )}`}
                >
                  {a.initials}
                </div>

                <p className="font-semibold text-foreground text-sm leading-tight">{a.name}</p>
                <p className="text-xs text-gray-400 mt-0.5">Class of {a.graduationYear}</p>

                {a.currentInstitution && (
                  <p className="text-sm text-gray-600 mt-2 leading-tight">
                    {a.currentInstitution}
                  </p>
                )}
                {a.currentOccupation && (
                  <p className="text-xs text-gray-400 mt-0.5">{a.currentOccupation}</p>
                )}
                {a.currentCity && (
                  <p className="text-xs text-gray-400 flex items-center gap-1 mt-1">
                    <span>📍</span> {a.currentCity}
                  </p>
                )}

                {a.linkedInUrl && (
                  <a
                    href={a.linkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                  >
                    LinkedIn →
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            {page > 1 && (
              <Link
                href={buildUrl({ search: currentSearch, year: currentYear, page: page - 1 })}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Previous
              </Link>
            )}
            <span className="text-sm text-gray-500">
              Page {page} of {totalPages}
            </span>
            {page < totalPages && (
              <Link
                href={buildUrl({ search: currentSearch, year: currentYear, page: page + 1 })}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Next
              </Link>
            )}
          </div>
        )}
      </div>

      <footer className="border-t border-gray-200 py-6 text-center text-xs text-gray-400 mt-4">
        Only verified alumni are shown in this directory.
      </footer>
    </main>
  );
}
