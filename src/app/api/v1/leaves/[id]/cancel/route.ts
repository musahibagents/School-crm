import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PATCH /api/v1/leaves/[id]/cancel — cancel own PENDING leave before start date
export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { role, id: userId, tenantId } = session.user;

  if (role !== "PROFESSOR" && role !== "SUPPORT_STAFF") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const leaveId = params.id;

  const leave = await prisma.leaveApplication.findUnique({
    where: { id: leaveId },
  });

  if (!leave) {
    return NextResponse.json({ error: "Leave application not found" }, { status: 404 });
  }

  // Data isolation: must be the applicant
  if (leave.applicantId !== userId) {
    return NextResponse.json({ error: "Forbidden: not your leave application" }, { status: 403 });
  }

  // Tenant isolation
  if (leave.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Only PENDING leaves can be cancelled
  if (leave.status !== "PENDING") {
    return NextResponse.json(
      { error: `Cannot cancel a leave that is already ${leave.status.toLowerCase()}` },
      { status: 422 }
    );
  }

  // Cannot cancel if start date is today or in the past
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const fromDate = new Date(leave.fromDate);
  fromDate.setHours(0, 0, 0, 0);

  if (fromDate <= today) {
    return NextResponse.json(
      { error: "Cannot cancel a leave that has already started or is starting today" },
      { status: 422 }
    );
  }

  const updated = await prisma.leaveApplication.update({
    where: { id: leaveId },
    data: { status: "CANCELLED", actionAt: new Date() },
  });

  return NextResponse.json({ success: true, leave: updated });
}
