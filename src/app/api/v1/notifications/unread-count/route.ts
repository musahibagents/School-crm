import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/v1/notifications/unread-count
// Auth: any authenticated user
// Returns: { count: number }
export async function GET(_req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ count: 0 });
  }

  const { id: userId, tenantId } = session.user;

  const count = await prisma.notification.count({
    where: {
      recipientId: userId!,
      tenantId: tenantId!,
      isRead: false,
    },
  });

  return NextResponse.json({ count });
}
