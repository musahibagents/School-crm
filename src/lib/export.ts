import { NextResponse } from "next/server";
import Papa from "papaparse";
import * as XLSX from "xlsx";

export interface ExportColumn {
  key: string;
  header: string;
}

/**
 * Format a Date to DD/MM/YYYY (Indian locale).
 * Returns empty string for null/undefined.
 */
export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Safely convert a Prisma Decimal (or any numeric-ish value) to a plain number.
 */
export function toNumber(val: unknown): number | string {
  if (val == null) return "";
  if (typeof val === "number") return val;
  if (typeof val === "object" && "toNumber" in val && typeof (val as { toNumber: () => number }).toNumber === "function") {
    return (val as { toNumber: () => number }).toNumber();
  }
  const n = Number(val);
  return isNaN(n) ? String(val) : n;
}

/**
 * Converts an array of objects to a CSV string using PapaParse.
 * Only the specified columns are included, in order.
 */
export function generateCSV(
  data: Record<string, unknown>[],
  columns: ExportColumn[]
): string {
  const rows = data.map((row) => {
    const obj: Record<string, unknown> = {};
    for (const col of columns) {
      obj[col.header] = row[col.key] ?? "";
    }
    return obj;
  });

  return Papa.unparse(rows, {
    columns: columns.map((c) => c.header),
  });
}

/**
 * Converts an array of objects to an Excel (.xlsx) Buffer using the xlsx library.
 */
export function generateExcel(
  data: Record<string, unknown>[],
  columns: ExportColumn[],
  sheetName: string
): Buffer {
  const rows = data.map((row) => {
    const obj: Record<string, unknown> = {};
    for (const col of columns) {
      obj[col.header] = row[col.key] ?? "";
    }
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(rows, {
    header: columns.map((c) => c.header),
  });

  // Auto-size columns based on header + content width
  const colWidths = columns.map((col) => {
    const maxContentLen = rows.reduce((max, row) => {
      const val = String(row[col.header] ?? "");
      return Math.max(max, val.length);
    }, col.header.length);
    return { wch: Math.min(maxContentLen + 2, 40) };
  });
  worksheet["!cols"] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const buffer = XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx",
  }) as Buffer;

  return buffer;
}

/**
 * Returns a NextResponse with the appropriate Content-Type and Content-Disposition
 * headers for a downloadable CSV or Excel file.
 */
export function exportResponse(
  content: string | Buffer,
  filename: string,
  type: "csv" | "xlsx"
): NextResponse {
  const isCSV = type === "csv";
  const contentType = isCSV
    ? "text/csv; charset=utf-8"
    : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

  const body: Uint8Array = isCSV
    ? new TextEncoder().encode(content as string)
    : new Uint8Array(content as Buffer);

  return new NextResponse(body as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}.${type}"`,
      "Cache-Control": "no-cache, no-store",
    },
  });
}
