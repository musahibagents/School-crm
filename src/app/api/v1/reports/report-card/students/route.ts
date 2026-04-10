import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/v1/reports/report-card/students
// Query: tenantId, classId, sectionId (optional)
// Returns list of active students for the report card generator UI
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!["TENANT_ADMIN", "SUPER_ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId") ?? session.user.tenantId ?? "";
  const classId = searchParams.get("classId");
  const sectionId = searchParams.get("sectionId");

  if (!tenantId || !classId) {
    return NextResponse.json({ error: "tenantId and classId required" }, { status: 400 });
  }

  // Tenant isolation
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  const students = await prisma.student.findMany({
    where: {
      tenantId,
      classId,
      ...(sectionId ? { sectionId } : {}),
      isActive: true,
      status: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      admissionNumber: true,
      rollNumber: true,
    },
    orderBy: [{ rollNumber: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ students });
}
