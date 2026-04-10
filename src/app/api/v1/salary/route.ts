import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/v1/salary?year=2026 — own salary slips (PROFESSOR or SUPPORT_STAFF only)
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, id: userId, tenantId } = session.user;

  if (role !== "PROFESSOR" && role !== "SUPPORT_STAFF") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 400 });
  }

  const { searchParams } = new URL(req.url);
  const year = parseInt(
    searchParams.get("year") ?? String(new Date().getFullYear()),
    10
  );

  if (year < 2000 || year > 2100) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  // Data isolation: resolve staffProfile for this user only
  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true, designation: true, employeeCode: true },
  });

  if (!staffProfile) {
    return NextResponse.json({ error: "Staff profile not found" }, { status: 404 });
  }

  const slips = await prisma.salarySlip.findMany({
    where: {
      staffProfileId: staffProfile.id,
      tenantId,
      year,
    },
    select: {
      id: true,
      month: true,
      year: true,
      workingDays: true,
      presentDays: true,
      absentDays: true,
      leaveDays: true,
      baseSalary: true,
      allowances: true,
      deductions: true,
      grossSalary: true,
      netSalary: true,
      status: true,
      paymentDate: true,
      slipUrl: true,
    },
    orderBy: { month: "desc" },
  });

  return NextResponse.json({
    slips,
    year,
    staffProfile: {
      id: staffProfile.id,
      designation: staffProfile.designation,
      employeeCode: staffProfile.employeeCode,
    },
  });
}
