import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-helpers";
import {
  generateCSV,
  generateExcel,
  exportResponse,
  formatDate,
  type ExportColumn,
} from "@/lib/export";

const columns: ExportColumn[] = [
  { key: "admissionNumber", header: "Admission No" },
  { key: "uniqueId", header: "Unique ID" },
  { key: "name", header: "Name" },
  { key: "className", header: "Class" },
  { key: "sectionName", header: "Section" },
  { key: "gender", header: "Gender" },
  { key: "dob", header: "Date of Birth" },
  { key: "guardianName", header: "Guardian Name" },
  { key: "guardianPhone", header: "Guardian Phone" },
  { key: "status", header: "Status" },
];

export async function GET(req: NextRequest) {
  try {
    const session = await requireRole(["TENANT_ADMIN", "SUPPORT_STAFF"]);
    const tenantId = session.user.tenantId;
    if (!tenantId) {
      return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") ?? "csv") as "csv" | "xlsx";
    const classId = searchParams.get("classId");
    const sectionId = searchParams.get("sectionId");

    const students = await prisma.student.findMany({
      where: {
        tenantId,
        ...(classId ? { classId } : {}),
        ...(sectionId ? { sectionId } : {}),
      },
      include: {
        class: { select: { name: true } },
        section: { select: { name: true } },
        guardianStudents: {
          where: { isPrimary: true },
          include: {
            guardian: {
              include: {
                user: { select: { name: true, phone: true } },
              },
            },
          },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });

    const data = students.map((s) => {
      const primaryGuardian = s.guardianStudents[0]?.guardian?.user;
      return {
        admissionNumber: s.admissionNumber,
        uniqueId: s.uniqueId,
        name: s.name,
        className: s.class?.name ?? "",
        sectionName: s.section?.name ?? "",
        gender: s.gender,
        dob: formatDate(s.dateOfBirth),
        guardianName: primaryGuardian?.name ?? "",
        guardianPhone: primaryGuardian?.phone ?? "",
        status: s.status,
      };
    });

    if (format === "xlsx") {
      const buffer = generateExcel(data, columns, "Students");
      return exportResponse(buffer, "students-export", "xlsx");
    }

    const csv = generateCSV(data, columns);
    return exportResponse(csv, "students-export", "csv");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
