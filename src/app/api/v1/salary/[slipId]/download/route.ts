import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { renderToBuffer } from "@react-pdf/renderer";
import { SalarySlipDocument } from "@/components/pdf/salary-slip";
import React from "react";

// GET /api/v1/salary/[slipId]/download — generate PDF salary slip
// Access: owner of the slip OR TENANT_ADMIN
export async function GET(
  _req: NextRequest,
  { params }: { params: { slipId: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, id: userId, tenantId } = session.user;

  // Fetch slip with staff and tenant info
  const slip = await prisma.salarySlip.findUnique({
    where: { id: params.slipId },
    include: {
      staffProfile: {
        include: {
          user: {
            select: { name: true, tenantId: true },
          },
        },
      },
    },
  });

  if (!slip) {
    return NextResponse.json({ error: "Salary slip not found" }, { status: 404 });
  }

  // Tenant isolation
  if (slip.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Access control: must be the staff member themselves or TENANT_ADMIN
  const isOwner = slip.staffProfile.userId === userId;
  const isAdmin = role === "TENANT_ADMIN" || role === "SUPER_ADMIN";

  if (!isOwner && !isAdmin) {
    return NextResponse.json({ error: "Forbidden: not your salary slip" }, { status: 403 });
  }

  // DRAFT slips cannot be downloaded (only APPROVED)
  if (slip.status === "PENDING" && !isAdmin) {
    return NextResponse.json(
      { error: "Slip is pending approval and cannot be downloaded yet" },
      { status: 422 }
    );
  }

  // Fetch tenant/school info
  const tenant = await prisma.tenant.findUnique({
    where: { id: slip.tenantId },
    select: { name: true, address: true, phone: true, email: true, city: true },
  });

  const schoolAddress = [tenant?.address, tenant?.city].filter(Boolean).join(", ");

  const allowances = (slip.allowances as Record<string, number>) ?? {};
  const deductions = (slip.deductions as Record<string, number>) ?? {};

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfElement = React.createElement(SalarySlipDocument, {
    staffName: slip.staffProfile.user.name,
    employeeCode: slip.staffProfile.employeeCode,
    designation: slip.staffProfile.designation,
    month: monthNames[slip.month - 1] ?? String(slip.month),
    year: slip.year,
    workingDays: slip.workingDays,
    presentDays: slip.presentDays,
    absentDays: slip.absentDays,
    basicSalary: Number(slip.baseSalary),
    allowances,
    deductions,
    grossSalary: Number(slip.grossSalary),
    netSalary: Number(slip.netSalary),
    schoolName: tenant?.name ?? "School",
    schoolAddress,
  });
  const pdfBuffer = await renderToBuffer(pdfElement as any);

  const filename = `salary-slip-${slip.staffProfile.employeeCode}-${monthNames[slip.month - 1]}-${slip.year}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(pdfBuffer.length),
    },
  });
}
