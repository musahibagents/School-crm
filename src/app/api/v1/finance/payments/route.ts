import { NextRequest, NextResponse } from "next/server";
import { getSessionOrNull } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import type { PaymentStatus } from "@prisma/client";

// GET /api/v1/finance/payments
export async function GET(req: NextRequest) {
  const session = await getSessionOrNull();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tenantId = session.user.tenantId;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  if (!["TENANT_ADMIN", "SUPER_ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") ?? undefined;
  const status = searchParams.get("status") as PaymentStatus | null;
  const studentId = searchParams.get("studentId") ?? undefined;
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const pageSize = 50;
  const skip = (page - 1) * pageSize;

  const where = {
    tenantId,
    ...(status ? { status } : {}),
    ...(studentId ? { studentId } : {}),
    ...(search
      ? {
          student: {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { admissionNumber: { contains: search, mode: "insensitive" as const } },
            ],
          },
        }
      : {}),
  };

  const [payments, total] = await Promise.all([
    prisma.feePayment.findMany({
      where,
      include: {
        student: {
          select: {
            name: true,
            admissionNumber: true,
            class: { select: { name: true } },
          },
        },
        feeStructure: { select: { name: true, feeType: true } },
      },
      orderBy: { dueDate: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.feePayment.count({ where }),
  ]);

  return NextResponse.json({ payments, total, page, pageSize });
}
