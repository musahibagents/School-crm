import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export function formatDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function calculateGrade(obtained: number, maxMarks: number): string {
  const pct = (obtained / maxMarks) * 100;
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  return "E";
}

export function calculateCBSEGrade(marksObtained: number, maxMarks: number): string {
  const pct = (marksObtained / maxMarks) * 100;
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  if (pct >= 21) return "E1";
  return "E2";
}

export function getCBSEGradePoint(grade: string): number {
  const points: Record<string, number> = {
    A1: 10, A2: 9, B1: 8, B2: 7, C1: 6, C2: 5, D: 4, E1: 0, E2: 0,
  };
  return points[grade] ?? 0;
}

export function getGradeColor(grade: string): string {
  const colors: Record<string, string> = {
    A1: "text-emerald-700 bg-emerald-50",
    A2: "text-green-700 bg-green-50",
    B1: "text-blue-700 bg-blue-50",
    B2: "text-sky-700 bg-sky-50",
    C1: "text-amber-700 bg-amber-50",
    C2: "text-orange-700 bg-orange-50",
    D: "text-red-600 bg-red-50",
    E1: "text-red-700 bg-red-50",
    E2: "text-red-800 bg-red-100",
    E: "text-red-700 bg-red-50",
  };
  return colors[grade] ?? "text-gray-700 bg-gray-50";
}

export function dobToDefaultPassword(dob: Date | string): string {
  const d = new Date(dob);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear());
  return `${dd}${mm}${yyyy}`;
}
