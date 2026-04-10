import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status"); // "sent" | "failed"
    const channel = searchParams.get("channel"); // "SMS" | "EMAIL"
    const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? "20")));

    const where: Record<string, unknown> = {
      feePayment: { student: { tenantId } },
    };
    if (status) where.status = status;
    if (channel) where.channel = channel;

    const [reminders, total] = await Promise.all([
      prisma.paymentReminder.findMany({
        where,
        include: {
          feePayment: {
            include: {
              student: { select: { id: true, name: true, admissionNumber: true } },
              feeStructure: { select: { name: true, amount: true } },
            },
          },
        },
        orderBy: { sentAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.paymentReminder.count({ where }),
    ]);

    return NextResponse.json({ reminders, total, page, limit });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
