import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pushToTenant } from "@/lib/pusher-server";

// GET /api/v1/circulars — list circulars for the user's role
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { tenantId, role } = session.user;
  if (!tenantId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  const url = new URL(req.url);
  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10)));
  const skip = (page - 1) * limit;

  // TENANT_ADMIN sees all; others see circulars targeting their role
  const where =
    role === "TENANT_ADMIN"
      ? { tenantId, isActive: true }
      : { tenantId, isActive: true, targetRoles: { has: role } };

  const [circulars, total] = await Promise.all([
    prisma.circular.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      skip,
      take: limit,
      include: {
        publishedBy: { select: { id: true, name: true } },
      },
    }),
    prisma.circular.count({ where }),
  ]);

  return NextResponse.json({
    circulars,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

// POST /api/v1/circulars — create circular (TENANT_ADMIN only)
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: userId, tenantId, role } = session.user;
  if (!tenantId || !userId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  if (role !== "TENANT_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { title, content, targetRoles, targetClassIds, fileUrl } = body;

  if (!title?.trim() || !content?.trim() || !Array.isArray(targetRoles) || targetRoles.length === 0) {
    return NextResponse.json(
      { error: "title, content, and targetRoles are required" },
      { status: 400 }
    );
  }

  const circular = await prisma.circular.create({
    data: {
      tenantId,
      title: title.trim(),
      content: content.trim(),
      targetRoles,
      targetClassIds: targetClassIds ?? [],
      publishedById: userId,
      fileUrl: fileUrl ?? null,
    },
    include: {
      publishedBy: { select: { id: true, name: true } },
    },
  });

  // Broadcast to tenant
  await pushToTenant(tenantId, "new-circular", {
    id: circular.id,
    title: circular.title,
    targetRoles: circular.targetRoles,
  });

  return NextResponse.json({ circular }, { status: 201 });
}

// PATCH /api/v1/circulars — deactivate circular
export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { tenantId, role } = session.user;
  if (!tenantId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  if (role !== "TENANT_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { circularId } = body;

  if (!circularId) {
    return NextResponse.json({ error: "circularId is required" }, { status: 400 });
  }

  const circular = await prisma.circular.updateMany({
    where: { id: circularId, tenantId },
    data: { isActive: false },
  });

  return NextResponse.json({ success: true, updated: circular.count });
}
