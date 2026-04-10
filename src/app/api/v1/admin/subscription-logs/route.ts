import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-helpers";

export async function GET(req: NextRequest) {
  try {
    await requireRole(["SUPER_ADMIN"]);

    const { searchParams } = new URL(req.url);
    const tenantId = searchParams.get("tenantId");
    const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? "20")));

    const where: Record<string, unknown> = {};
    if (tenantId) where.tenantId = tenantId;

    const [logs, total] = await Promise.all([
      prisma.subscriptionLog.findMany({
        where,
        include: {
          tenant: { select: { id: true, name: true, schoolCode: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.subscriptionLog.count({ where }),
    ]);

    return NextResponse.json({ logs, total, page, limit });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
