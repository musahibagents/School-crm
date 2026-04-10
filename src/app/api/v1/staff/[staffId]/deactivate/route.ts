import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

// POST /api/v1/staff/[staffId]/deactivate — soft deactivate or reactivate
export async function POST(
  req: NextRequest,
  { params }: { params: { staffId: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "staff:update")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { staffId } = params;
  const tenantId = session.user.tenantId;

  // Check action from body
  let action: string = "deactivate";
  try {
    const body = await req.json();
    if (body.action === "reactivate") {
      action = "reactivate";
    }
  } catch {
    // Default action is deactivate
  }

  // Verify staff exists and belongs to this tenant
  const staffProfile = await prisma.staffProfile.findFirst({
    where: {
      userId: staffId,
      user: { tenantId },
    },
    select: { id: true, userId: true },
  });

  if (!staffProfile) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  if (action === "deactivate") {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: staffId },
        data: { isActive: false },
      }),
      prisma.staffProfile.update({
        where: { userId: staffId },
        data: { relievingDate: new Date() },
      }),
    ]);

    return NextResponse.json({ message: "Staff member deactivated successfully" });
  } else {
    // Reactivate
    await prisma.$transaction([
      prisma.user.update({
        where: { id: staffId },
        data: { isActive: true },
      }),
      prisma.staffProfile.update({
        where: { userId: staffId },
        data: { relievingDate: null },
      }),
    ]);

    return NextResponse.json({ message: "Staff member reactivated successfully" });
  }
}
