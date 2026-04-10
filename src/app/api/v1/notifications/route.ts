import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PATCH /api/v1/notifications — mark ALL notifications as read
export async function PATCH(_req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: userId, tenantId } = session.user;

  const result = await prisma.notification.updateMany({
    where: {
      recipientId: userId!,
      tenantId: tenantId!,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return NextResponse.json({ success: true, updated: result.count });
}

// GET /api/v1/notifications
// Auth: any authenticated user
// Query: page, limit, unreadOnly
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: userId, tenantId } = session.user;

  const url = new URL(req.url);
  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10)));
  const unreadOnly = url.searchParams.get("unreadOnly") === "true";

  const skip = (page - 1) * limit;

  const where = {
    recipientId: userId!,
    tenantId: tenantId!,
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const [notifications, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        data: true,
        isRead: true,
        readAt: true,
        createdAt: true,
        channels: true,
        sender: {
          select: { id: true, name: true, role: true },
        },
      },
    }),
    prisma.notification.count({ where }),
  ]);

  return NextResponse.json({
    notifications,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasMore: skip + notifications.length < total,
    },
  });
}
