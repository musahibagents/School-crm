import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyCronSecret } from "@/lib/cron-auth";

/**
 * CRON: Monthly Salary Slip Generation
 * Schedule: 1st of each month at 2 AM (0 2 1 * *)
 *
 * For each active tenant:
 * 1. Find all active staff with staffProfile
 * 2. Count working days, present days, absent days, approved leave days for previous month
 * 3. Calculate salary proportional to attendance
 * 4. Create SalarySlip with status PENDING (needs TENANT_ADMIN approval)
 * 5. Notify TENANT_ADMIN
 */
export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Calculate previous month range
    const now = new Date();
    const prevMonth = now.getMonth() === 0 ? 12 : now.getMonth(); // 1-indexed
    const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

    const monthStart = new Date(prevYear, prevMonth - 1, 1); // first day of prev month
    const monthEnd = new Date(prevYear, prevMonth, 0); // last day of prev month

    // Get all active tenants
    const tenants = await prisma.tenant.findMany({
      where: { isActive: true },
    });

    let tenantsProcessed = 0;
    let slipsGenerated = 0;

    for (const tenant of tenants) {
      try {
        // Find all active staff for this tenant
        const staffProfiles = await prisma.staffProfile.findMany({
          where: {
            user: {
              tenantId: tenant.id,
              isActive: true,
              role: { in: ["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"] },
            },
          },
          include: {
            user: true,
          },
        });

        for (const staff of staffProfiles) {
          try {
            // Check if slip already exists for this month
            const existingSlip = await prisma.salarySlip.findUnique({
              where: {
                staffProfileId_month_year: {
                  staffProfileId: staff.id,
                  month: prevMonth,
                  year: prevYear,
                },
              },
            });

            if (existingSlip) continue;

            // Count working days (exclude Sundays)
            let workingDays = 0;
            const tempDate = new Date(monthStart);
            while (tempDate <= monthEnd) {
              if (tempDate.getDay() !== 0) {
                // Check for holidays
                const isHoliday = await prisma.holiday.findFirst({
                  where: {
                    tenantId: tenant.id,
                    date: tempDate,
                  },
                });
                if (!isHoliday) workingDays++;
              }
              tempDate.setDate(tempDate.getDate() + 1);
            }

            // Count present days from StaffAttendance
            const presentCount = await prisma.staffAttendance.count({
              where: {
                staffProfileId: staff.id,
                tenantId: tenant.id,
                date: { gte: monthStart, lte: monthEnd },
                status: { in: ["PRESENT", "LATE", "HALF_DAY"] },
              },
            });

            // Count half days (count as 0.5)
            const halfDayCount = await prisma.staffAttendance.count({
              where: {
                staffProfileId: staff.id,
                tenantId: tenant.id,
                date: { gte: monthStart, lte: monthEnd },
                status: "HALF_DAY",
              },
            });

            // Count approved leave days
            const approvedLeaves = await prisma.leaveApplication.findMany({
              where: {
                applicantId: staff.userId,
                tenantId: tenant.id,
                status: "APPROVED",
                fromDate: { lte: monthEnd },
                toDate: { gte: monthStart },
              },
            });

            let leaveDays = 0;
            for (const leave of approvedLeaves) {
              const leaveStart = new Date(
                Math.max(leave.fromDate.getTime(), monthStart.getTime())
              );
              const leaveEnd = new Date(
                Math.min(leave.toDate.getTime(), monthEnd.getTime())
              );
              const days =
                Math.floor(
                  (leaveEnd.getTime() - leaveStart.getTime()) /
                    (1000 * 60 * 60 * 24)
                ) + 1;
              leaveDays += days;
            }

            const effectivePresentDays = presentCount - halfDayCount * 0.5;
            const absentDays = Math.max(
              0,
              workingDays - effectivePresentDays - leaveDays
            );

            // Calculate salary
            const baseSalary = Number(staff.baseSalary);
            const salaryComponents = (staff.salaryComponents as Record<string, number>) ?? {};

            const totalAllowances = Object.values(salaryComponents).reduce(
              (sum: number, val: number) => sum + (val || 0),
              0
            );

            // Proportional deduction for absent days (not leave days — those are paid)
            const dailyRate = (baseSalary + totalAllowances) / workingDays;
            const absentDeduction = absentDays * dailyRate;

            const grossSalary = baseSalary + totalAllowances;
            const netSalary = Math.max(0, grossSalary - absentDeduction);

            // Build allowances and deductions JSON
            const allowances = { ...salaryComponents };
            const deductions: Record<string, number> = {};
            if (absentDeduction > 0) {
              deductions.absentDeduction = Math.round(absentDeduction * 100) / 100;
            }

            await prisma.salarySlip.create({
              data: {
                tenantId: tenant.id,
                staffProfileId: staff.id,
                month: prevMonth,
                year: prevYear,
                workingDays,
                presentDays: Math.round(effectivePresentDays),
                absentDays: Math.round(absentDays),
                leaveDays,
                baseSalary,
                allowances,
                deductions,
                grossSalary: Math.round(grossSalary * 100) / 100,
                netSalary: Math.round(netSalary * 100) / 100,
                status: "PENDING",
              },
            });

            slipsGenerated++;
          } catch (staffErr) {
            console.error(
              `[Cron:salary-generation] Failed for staff ${staff.id}:`,
              staffErr
            );
          }
        }

        // Notify TENANT_ADMINs about salary slips
        const tenantAdmins = await prisma.user.findMany({
          where: {
            tenantId: tenant.id,
            role: "TENANT_ADMIN",
            isActive: true,
          },
        });

        for (const admin of tenantAdmins) {
          try {
            await prisma.notification.create({
              data: {
                tenantId: tenant.id,
                recipientId: admin.id,
                type: "SALARY_PROCESSED",
                title: "Monthly Salary Slips Generated",
                message: `Salary slips for ${monthStart.toLocaleString("en-IN", { month: "long", year: "numeric" })} have been generated and are awaiting your approval.`,
                channels: ["IN_APP"],
                data: {
                  month: prevMonth,
                  year: prevYear,
                  slipsCount: slipsGenerated,
                },
              },
            });
          } catch (notifErr) {
            console.error(
              `[Cron:salary-generation] Failed to notify admin ${admin.id}:`,
              notifErr
            );
          }
        }

        tenantsProcessed++;
      } catch (tenantErr) {
        console.error(
          `[Cron:salary-generation] Failed for tenant ${tenant.id}:`,
          tenantErr
        );
      }
    }

    console.log(
      `[Cron:salary-generation] Tenants: ${tenantsProcessed}, Slips: ${slipsGenerated}`
    );

    return NextResponse.json({
      success: true,
      tenants: tenantsProcessed,
      slipsGenerated,
      month: prevMonth,
      year: prevYear,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[Cron:salary-generation] Fatal error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
