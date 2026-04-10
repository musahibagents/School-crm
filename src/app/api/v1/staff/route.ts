import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";

export async function GET() {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const staff = await prisma.staffProfile.findMany({
      where: { user: { tenantId, isActive: true } },
      include: {
        user: { select: { id: true, name: true, phone: true, role: true } },
      },
      orderBy: { user: { name: "asc" } },
    });

    return NextResponse.json({ staff });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
