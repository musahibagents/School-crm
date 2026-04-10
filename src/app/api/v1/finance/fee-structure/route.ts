import { NextRequest, NextResponse } from "next/server";
import { getSessionOrNull } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import type { FeeType, FeeFrequency } from "@prisma/client";

// GET /api/v1/finance/fee-structure
export async function GET(req: NextRequest) {
  const session = await getSessionOrNull();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tenantId = session.user.tenantId;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const academicYearId = searchParams.get("academicYearId") ?? undefined;
  const classId = searchParams.get("classId") ?? undefined;

  const structures = await prisma.feeStructure.findMany({
    where: {
      tenantId,
      ...(academicYearId ? { academicYearId } : {}),
      ...(classId ? { classId } : {}),
    },
    include: {
      academicYear: { select: { name: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ structures });
}

// POST /api/v1/finance/fee-structure
export async function POST(req: NextRequest) {
  const session = await getSessionOrNull();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tenantId = session.user.tenantId;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  if (!["TENANT_ADMIN", "SUPER_ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: {
    name: string;
    feeType: FeeType;
    amount: number;
    frequency: FeeFrequency;
    dueDate?: string;
    academicYearId: string;
    classId?: string;
    lateFinePerDay?: number;
  };

  try {
    body = await req.json() as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.name || !body.feeType || !body.amount || !body.academicYearId) {
    return NextResponse.json({ error: "name, feeType, amount, academicYearId required" }, { status: 400 });
  }

  const structure = await prisma.feeStructure.create({
    data: {
      tenantId,
      name: body.name,
      feeType: body.feeType,
      amount: body.amount,
      frequency: body.frequency ?? "MONTHLY",
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      academicYearId: body.academicYearId,
      classId: body.classId || null,
      lateFinePerDay: body.lateFinePerDay ?? null,
      isActive: true,
    },
    include: {
      academicYear: { select: { name: true } },
    },
  });

  return NextResponse.json({ structure }, { status: 201 });
}
