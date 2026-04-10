import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createBranchSchema = z.object({
  name: z.string().min(1).max(200),
  code: z.string().min(1).max(10),
  address: z.string().max(500).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email().max(200).optional().nullable(),
  principalName: z.string().max(200).optional().nullable(),
  isMainBranch: z.boolean().optional().default(false),
});

export async function GET() {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  try {
    const branches = await prisma.branch.findMany({
      where: { tenantId },
      include: {
        _count: { select: { students: true, staff: true, classes: true } },
      },
      orderBy: [{ isMainBranch: "desc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ branches });
  } catch (error) {
    console.error("GET /api/v1/settings/branches error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  const userRole = headers().get("x-user-role");

  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  if (userRole !== "TENANT_ADMIN" && userRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createBranchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const code = data.code.toUpperCase().replace(/\s+/g, "");

    // Check for duplicate code within tenant
    const existing = await prisma.branch.findFirst({
      where: { tenantId, code },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Branch code already exists for this school" },
        { status: 409 }
      );
    }

    const branch = await prisma.branch.create({
      data: {
        tenantId,
        name: data.name.trim(),
        code,
        address: data.address?.trim() || null,
        city: data.city?.trim() || null,
        phone: data.phone?.trim() || null,
        email: data.email?.trim() || null,
        principalName: data.principalName?.trim() || null,
        isMainBranch: data.isMainBranch,
      },
      include: {
        _count: { select: { students: true, staff: true, classes: true } },
      },
    });

    return NextResponse.json({ branch }, { status: 201 });
  } catch (error) {
    console.error("POST /api/v1/settings/branches error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
