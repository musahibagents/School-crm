import { NextRequest, NextResponse } from "next/server";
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
  { key: "uniqueId", header: "Unique ID" },
  { key: "name", header: "Name" },
  { key: "role", header: "Role" },
  { key: "email", header: "Email" },
  { key: "phone", header: "Phone" },
  { key: "employmentType", header: "Employment Type" },
  { key: "department", header: "Department" },
  { key: "joinDate", header: "Join Date" },
  { key: "status", header: "Status" },
];

export async function GET(req: NextRequest) {
  try {
    const session = await requireRole(["TENANT_ADMIN"]);
    const tenantId = session.user.tenantId;
    if (!tenantId) {
      return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") ?? "csv") as "csv" | "xlsx";

    const users = await prisma.user.findMany({
      where: {
        tenantId,
        role: { in: ["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"] },
      },
      include: {
        staffProfile: {
          select: {
            employmentType: true,
            department: true,
            joiningDate: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    const data = users.map((u) => ({
      uniqueId: u.uniqueId,
      name: u.name,
      role: u.role,
      email: u.email ?? "",
      phone: u.phone ?? "",
      employmentType: u.staffProfile?.employmentType ?? "",
      department: u.staffProfile?.department ?? "",
      joinDate: formatDate(u.staffProfile?.joiningDate),
      status: u.isActive ? "ACTIVE" : "INACTIVE",
    }));

    if (format === "xlsx") {
      const buffer = generateExcel(data, columns, "Staff");
      return exportResponse(buffer, "staff-export", "xlsx");
    }

    const csv = generateCSV(data, columns);
    return exportResponse(csv, "staff-export", "csv");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
