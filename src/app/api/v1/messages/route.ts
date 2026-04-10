import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pushToUser } from "@/lib/pusher-server";

// GET /api/v1/messages — list conversations grouped by threadId
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: userId, tenantId, role } = session.user;
  if (!tenantId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  // Get all messages where user is sender or receiver
  const messages = await prisma.message.findMany({
    where: {
      tenantId,
      OR: [{ senderId: userId! }, { receiverId: userId! }],
      threadId: { not: null },
    },
    orderBy: { createdAt: "desc" },
    include: {
      sender: { select: { id: true, name: true, role: true, photoUrl: true } },
      receiver: { select: { id: true, name: true, role: true, photoUrl: true } },
    },
  });

  // Group by threadId, pick latest message per thread + unread count
  const threadMap = new Map<
    string,
    {
      threadId: string;
      lastMessage: (typeof messages)[0];
      unreadCount: number;
      otherUser: { id: string; name: string; role: string; photoUrl: string | null };
    }
  >();

  for (const msg of messages) {
    const tid = msg.threadId!;
    const existing = threadMap.get(tid);
    const isUnread = msg.receiverId === userId && !msg.isRead;
    const otherUser = msg.senderId === userId ? msg.receiver : msg.sender;

    if (!existing) {
      threadMap.set(tid, {
        threadId: tid,
        lastMessage: msg,
        unreadCount: isUnread ? 1 : 0,
        otherUser,
      });
    } else {
      if (isUnread) existing.unreadCount++;
      // lastMessage is already the latest since ordered desc
    }
  }

  const threads = Array.from(threadMap.values()).sort(
    (a, b) => b.lastMessage.createdAt.getTime() - a.lastMessage.createdAt.getTime()
  );

  return NextResponse.json({ threads });
}

// POST /api/v1/messages — send a message
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: userId, tenantId } = session.user;
  if (!tenantId || !userId) {
    return NextResponse.json({ error: "No tenant" }, { status: 403 });
  }

  const body = await req.json();
  const { receiverId, content, threadId: providedThreadId } = body;

  if (!receiverId || !content?.trim()) {
    return NextResponse.json({ error: "receiverId and content are required" }, { status: 400 });
  }

  // Auto-generate threadId from sorted sender+receiver IDs
  const threadId =
    providedThreadId || [userId, receiverId].sort().join("-");

  const message = await prisma.message.create({
    data: {
      tenantId,
      senderId: userId,
      receiverId,
      content: content.trim(),
      threadId,
    },
    include: {
      sender: { select: { id: true, name: true, role: true, photoUrl: true } },
      receiver: { select: { id: true, name: true, role: true, photoUrl: true } },
    },
  });

  // Trigger Pusher event
  await pushToUser(receiverId, "new-message", {
    id: message.id,
    threadId: message.threadId,
    senderId: message.senderId,
    senderName: message.sender.name,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
  });

  return NextResponse.json({ message });
}
