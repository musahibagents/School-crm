import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireSession, requireTenantAccess } from "@/lib/auth-helpers";

// Approve all DRAFT salary slips for a given month
export async function POST(request: Request) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  try {
    const session = await requireSession();
    await requireTenantAccess(tenantId);

    if (session.user.role !== "TENANT_ADMIN" && session.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Only Tenant Admin can approve salary" }, { status: 403 });
    }

    const { month, year, slipIds } = await request.json();

    if (!month || !year) {
      return NextResponse.json({ error: "Month and year required" }, { status: 400 });
    }

    // If specific IDs provided, approve only those; otherwise approve all PENDING for the month
    const whereClause = slipIds?.length
      ? { id: { in: slipIds }, tenantId, status: "PENDING" as const }
      : { tenantId, month: Number(month), year: Number(year), status: "PENDING" as const };

    const updated = await prisma.salarySlip.updateMany({
      where: whereClause,
      data: {
        status: "PROCESSED",
      },
    });

    return NextResponse.json({
      success: true,
      approved: updated.count,
    });
  } catch (error) {
    console.error("Salary approval error:", error);
    return NextResponse.json({ error: "Failed to approve salary" }, { status: 500 });
  }
}
