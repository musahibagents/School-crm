import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/v1/messages/[threadId] — all messages in a thread
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ threadId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { threadId } = await params;
  const { tenantId, id: userId } = session.user;

  if (!tenantId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  const messages = await prisma.message.findMany({
    where: {
      tenantId,
      threadId,
      OR: [{ senderId: userId! }, { receiverId: userId! }],
    },
    orderBy: { createdAt: "asc" },
    include: {
      sender: { select: { id: true, name: true, role: true, photoUrl: true } },
      receiver: { select: { id: true, name: true, role: true, photoUrl: true } },
    },
  });

  return NextResponse.json({ messages });
}

// PATCH /api/v1/messages/[threadId] — mark all messages in thread as read
export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ threadId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { threadId } = await params;
  const { tenantId, id: userId } = session.user;

  if (!tenantId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  const result = await prisma.message.updateMany({
    where: {
      tenantId,
      threadId,
      receiverId: userId!,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return NextResponse.json({ success: true, updated: result.count });
}
