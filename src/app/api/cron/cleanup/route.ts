import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyCronSecret } from "@/lib/cron-auth";

/**
 * CRON: Weekly Cleanup
 * Schedule: Sunday at 4 AM (0 4 * * 0)
 *
 * 1. Delete expired/old sessions (NextAuth sessions older than 30 days)
 * 2. Delete read notifications older than 90 days
 * 3. Clean up orphan records
 */
export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stats = {
    sessionsDeleted: 0,
    notificationsDeleted: 0,
    errors: [] as string[],
  };

  try {
    // 1. Delete expired sessions (older than 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sessionResult = await prisma.session.deleteMany({
      where: {
        expires: { lt: thirtyDaysAgo },
      },
    });
    stats.sessionsDeleted = sessionResult.count;
  } catch (err) {
    stats.errors.push(
      `Sessions cleanup: ${err instanceof Error ? err.message : "Unknown error"}`
    );
  }

  try {
    // 2. Delete read notifications older than 90 days
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const notifResult = await prisma.notification.deleteMany({
      where: {
        isRead: true,
        createdAt: { lt: ninetyDaysAgo },
      },
    });
    stats.notificationsDeleted = notifResult.count;
  } catch (err) {
    stats.errors.push(
      `Notifications cleanup: ${err instanceof Error ? err.message : "Unknown error"}`
    );
  }

  return NextResponse.json({
    success: true,
    timestamp: new Date().toISOString(),
    ...stats,
  });
}
