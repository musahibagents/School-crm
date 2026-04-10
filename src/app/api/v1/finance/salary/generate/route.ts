import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireSession, requireTenantAccess } from "@/lib/auth-helpers";

// Generate salary slips for all staff for a given month
export async function POST(request: Request) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  try {
    const session = await requireSession();
    await requireTenantAccess(tenantId);

    if (session.user.role !== "TENANT_ADMIN" && session.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Only Tenant Admin can generate salary" }, { status: 403 });
    }

    const { month, year } = await request.json();

    if (!month || !year || month < 1 || month > 12) {
      return NextResponse.json({ error: "Valid month (1-12) and year required" }, { status: 400 });
    }

    // Check if salary already generated for this month
    const existing = await prisma.salarySlip.findFirst({
      where: { tenantId, month, year },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Salary slips for ${month}/${year} already generated. Delete existing slips first.` },
        { status: 409 }
      );
    }

    // Get all active staff
    const staffProfiles = await prisma.staffProfile.findMany({
      where: {
        user: { tenantId, isActive: true, role: { in: ["PROFESSOR", "SUPPORT_STAFF", "TENANT_ADMIN"] } },
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    // Calculate working days in the month (Mon-Sat, exclude Sundays)
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0); // last day of month
    let workingDays = 0;
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      if (d.getDay() !== 0) workingDays++; // exclude Sunday
    }

    const salarySlips = [];

    for (const staff of staffProfiles) {
      // Count present days from StaffAttendance
      const presentCount = await prisma.staffAttendance.count({
        where: {
          staffProfileId: staff.id,
          tenantId,
          date: { gte: startDate, lte: endDate },
          status: "PRESENT",
        },
      });

      // Count approved leaves
      const approvedLeaves = await prisma.leaveApplication.count({
        where: {
          applicantId: staff.user.id,
          tenantId,
          status: "APPROVED",
          fromDate: { lte: endDate },
          toDate: { gte: startDate },
        },
      });

      const absentDays = workingDays - presentCount - approvedLeaves;
      const baseSalary = staff.baseSalary?.toNumber() ?? 0;

      // Deductions: proportional to absent days (beyond approved leaves)
      const perDaySalary = baseSalary / workingDays;
      const absentDeduction = Math.max(0, absentDays) * perDaySalary;

      // Standard allowances (simplified)
      const hra = baseSalary * 0.2;  // 20% HRA
      const ta = 1600;                // Fixed transport allowance
      const grossSalary = baseSalary + hra + ta;

      // Standard deductions
      const pf = baseSalary * 0.12;  // 12% PF
      const professionalTax = grossSalary > 15000 ? 200 : 0; // Karnataka professional tax
      const totalDeductions = pf + professionalTax + Math.round(absentDeduction);
      const netSalary = Math.round(grossSalary - totalDeductions);

      salarySlips.push({
        tenantId,
        staffProfileId: staff.id,
        month,
        year,
        workingDays,
        presentDays: presentCount,
        leaveDays: approvedLeaves,
        absentDays: Math.max(0, absentDays),
        baseSalary,
        allowances: { hra, ta },
        deductions: { pf, professionalTax, absentDeduction: Math.round(absentDeduction) },
        grossSalary: Math.round(grossSalary),
        netSalary: Math.max(0, netSalary),
        status: "PENDING" as const,
      });
    }

    // Batch create all slips
    const created = await prisma.salarySlip.createMany({
      data: salarySlips,
    });

    return NextResponse.json({
      success: true,
      generated: created.count,
      month,
      year,
      workingDays,
    });
  } catch (error) {
    console.error("Salary generation error:", error);
    return NextResponse.json({ error: "Failed to generate salary" }, { status: 500 });
  }
}
