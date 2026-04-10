import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteParams {
  params: { id: string };
}

// PATCH /api/v1/notifications/[id] — mark single notification as read
export async function PATCH(_req: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: userId, tenantId } = session.user;
  const { id } = params;

  // Verify the notification belongs to this user
  const notification = await prisma.notification.findFirst({
    where: {
      id,
      recipientId: userId!,
      tenantId: tenantId!,
    },
    select: { id: true, isRead: true },
  });

  if (!notification) {
    return NextResponse.json({ error: "Notification not found" }, { status: 404 });
  }

  if (notification.isRead) {
    return NextResponse.json({ success: true, alreadyRead: true });
  }

  await prisma.notification.update({
    where: { id },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return NextResponse.json({ success: true });
}

// DELETE /api/v1/notifications/[id] — dismiss/delete notification
export async function DELETE(_req: NextRequest, { params }: RouteParams) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: userId, tenantId } = session.user;
  const { id } = params;

  const notification = await prisma.notification.findFirst({
    where: {
      id,
      recipientId: userId!,
      tenantId: tenantId!,
    },
    select: { id: true },
  });

  if (!notification) {
    return NextResponse.json({ error: "Notification not found" }, { status: 404 });
  }

  await prisma.notification.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
