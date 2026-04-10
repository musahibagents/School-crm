"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

// ─── Column Definition ────────────────────────────────────────────────────────

export interface ColumnDef<TData> {
  /** Unique key matching a property on TData, or a custom string for computed columns */
  key: string;
  /** Header label shown in <th> */
  header: string;
  /** Minimum column width in Tailwind class form; optional */
  className?: string;
  /**
   * Custom cell renderer. Receives the full row object.
   * If omitted, the value at `key` is rendered as a string.
   */
  cell?: (row: TData) => React.ReactNode;
  /**
   * Value accessor used for client-side search filtering.
   * Defaults to `String(row[key])` if key is a direct property.
   */
  accessorFn?: (row: TData) => string;
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface DataTableProps<TData> {
  /** Column definitions */
  columns: ColumnDef<TData>[];
  /** Row data */
  data: TData[];
  /**
   * Show a search input above the table.
   * When true, all string-accessible column values are searched.
   */
  searchable?: boolean;
  /** Placeholder text for the search input */
  searchPlaceholder?: string;
  /** Message shown when no rows match */
  emptyMessage?: string;
  /** Additional className for the outer wrapper */
  className?: string;
  /** Callback fired when a row is clicked */
  onRowClick?: (row: TData) => void;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

// ─── Component ────────────────────────────────────────────────────────────────

export function DataTable<TData extends Record<string, unknown>>({
  columns,
  data,
  searchable = false,
  searchPlaceholder = "Search…",
  emptyMessage = "No records found.",
  className,
  onRowClick,
}: DataTableProps<TData>) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [pageSize, setPageSize] = React.useState<PageSize>(10);
  const [pageIndex, setPageIndex] = React.useState(0);

  // ── Client-side search filtering ──────────────────────────────────────────
  const filteredData = React.useMemo(() => {
    if (!searchable || searchQuery.trim() === "") return data;
    const q = searchQuery.toLowerCase();
    return data.filter((row) => {
      return columns.some((col) => {
        const text = col.accessorFn
          ? col.accessorFn(row)
          : col.key in row
          ? String(row[col.key] ?? "")
          : "";
        return text.toLowerCase().includes(q);
      });
    });
  }, [data, columns, searchable, searchQuery]);

  // ── Pagination ────────────────────────────────────────────────────────────
  const totalRows = filteredData.length;
  const pageCount = Math.max(1, Math.ceil(totalRows / pageSize));

  // Reset to first page whenever filter or page size changes
  React.useEffect(() => {
    setPageIndex(0);
  }, [searchQuery, pageSize]);

  // Clamp pageIndex if filtered data shrinks
  const safePageIndex = Math.min(pageIndex, pageCount - 1);

  const paginatedData = React.useMemo(() => {
    const start = safePageIndex * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, safePageIndex, pageSize]);

  const startRow = totalRows === 0 ? 0 : safePageIndex * pageSize + 1;
  const endRow = Math.min(safePageIndex * pageSize + pageSize, totalRows);

  // ── Cell renderer helper ──────────────────────────────────────────────────
  function renderCell(col: ColumnDef<TData>, row: TData): React.ReactNode {
    if (col.cell) return col.cell(row);
    const value = col.key in row ? row[col.key] : undefined;
    if (value === null || value === undefined) return <span className="text-zinc-400">—</span>;
    return String(value);
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {/* ── Toolbar ──────────────────────────────────────────────────────── */}
      {searchable && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
          <Input
            type="search"
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            aria-label="Search table"
          />
        </div>
      )}

      {/* ── Table ────────────────────────────────────────────────────────── */}
      <div className="rounded-lg border border-zinc-200 bg-white overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-zinc-50 hover:bg-zinc-50">
              {columns.map((col) => (
                <TableHead key={col.key} className={cn("font-semibold text-zinc-700", col.className)}>
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedData.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center text-sm text-zinc-500"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              paginatedData.map((row, rowIndex) => (
                <TableRow
                  key={rowIndex}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(onRowClick && "cursor-pointer hover:bg-blue-50/50")}
                >
                  {columns.map((col) => (
                    <TableCell key={col.key} className={col.className}>
                      {renderCell(col, row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* ── Pagination Controls ───────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        {/* Row count info */}
        <p className="text-sm text-zinc-500 shrink-0">
          {totalRows === 0 ? (
            "No records"
          ) : (
            <>
              Showing <span className="font-medium text-zinc-700">{startRow}–{endRow}</span> of{" "}
              <span className="font-medium text-zinc-700">{totalRows}</span> records
            </>
          )}
        </p>

        <div className="flex items-center gap-4 flex-wrap">
          {/* Rows per page selector */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-zinc-500 shrink-0">Rows per page</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => setPageSize(Number(val) as PageSize)}
            >
              <SelectTrigger className="h-8 w-[70px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Page navigation */}
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPageIndex(0)}
              disabled={safePageIndex === 0}
              aria-label="First page"
            >
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              disabled={safePageIndex === 0}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <span className="text-sm text-zinc-600 px-2 tabular-nums">
              {safePageIndex + 1} / {pageCount}
            </span>

            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
              disabled={safePageIndex >= pageCount - 1}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPageIndex(pageCount - 1)}
              disabled={safePageIndex >= pageCount - 1}
              aria-label="Last page"
            >
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
