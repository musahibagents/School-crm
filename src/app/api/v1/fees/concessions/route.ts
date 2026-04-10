import { NextRequest, NextResponse } from "next/server";
import { getSessionOrNull } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { createConcessionSchema } from "@/lib/validators/concession";

// GET /api/v1/fees/concessions — list all concessions for tenant
export async function GET(req: NextRequest) {
  const session = await getSessionOrNull();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tenantId = session.user.tenantId;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  const concessions = await prisma.concession.findMany({
    where: { tenantId },
    include: {
      _count: { select: { studentConcessions: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const data = concessions.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    value: Number(c.value),
    applicableFeeTypes: c.applicableFeeTypes,
    isActive: c.isActive,
    createdAt: c.createdAt.toISOString(),
    studentCount: c._count.studentConcessions,
  }));

  return NextResponse.json({ concessions: data });
}

// POST /api/v1/fees/concessions — create a concession
export async function POST(req: NextRequest) {
  const session = await getSessionOrNull();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tenantId = session.user.tenantId;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  if (!["TENANT_ADMIN", "SUPER_ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createConcessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, type, value, applicableFeeTypes, isActive } = parsed.data;

  const concession = await prisma.concession.create({
    data: {
      tenantId,
      name,
      type,
      value,
      applicableFeeTypes,
      isActive: isActive ?? true,
    },
  });

  return NextResponse.json(
    {
      concession: {
        id: concession.id,
        name: concession.name,
        type: concession.type,
        value: Number(concession.value),
        applicableFeeTypes: concession.applicableFeeTypes,
        isActive: concession.isActive,
        createdAt: concession.createdAt.toISOString(),
        studentCount: 0,
      },
    },
    { status: 201 }
  );
}
