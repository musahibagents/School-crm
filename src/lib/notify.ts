import { prisma } from "@/lib/prisma";
import { pushToUser } from "@/lib/pusher-server";
import type { NotificationType } from "@prisma/client";

interface CreateNotificationParams {
  tenantId: string;
  recipientId: string;
  senderId?: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  channels?: string[];
}

/**
 * Create a notification in the database and push it in real-time via Pusher.
 * Pusher delivery is fire-and-forget — if it fails, the DB notification still exists.
 *
 * Usage:
 * ```ts
 * await createNotification({
 *   tenantId,
 *   recipientId: parentUserId,
 *   senderId: adminUserId,
 *   type: "LEAVE_APPROVED",
 *   title: "Leave Approved",
 *   message: "Your leave from 5 Jan to 7 Jan has been approved.",
 * });
 * ```
 */
export async function createNotification(params: CreateNotificationParams) {
  const notification = await prisma.notification.create({
    data: {
      tenantId: params.tenantId,
      recipientId: params.recipientId,
      senderId: params.senderId ?? null,
      type: params.type as NotificationType,
      title: params.title,
      message: params.message,
      data: (params.data as any) ?? undefined,
      channels: (params.channels ?? ["IN_APP"]) as any,
    },
    select: {
      id: true,
      type: true,
      title: true,
      message: true,
      data: true,
      createdAt: true,
    },
  });

  // Push in real-time — fire and forget
  pushToUser(params.recipientId, "new-notification", {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    data: notification.data,
    createdAt: notification.createdAt.toISOString(),
  }).catch(() => {
    // Silently ignore — the DB record exists as fallback
  });

  return notification;
}

/**
 * Bulk-create notifications for multiple recipients.
 * Uses createMany for DB efficiency, then pushes individually.
 */
export async function createBulkNotifications(
  params: Omit<CreateNotificationParams, "recipientId"> & { recipientIds: string[] }
) {
  if (params.recipientIds.length === 0) return [];

  const data = params.recipientIds.map((recipientId) => ({
    tenantId: params.tenantId,
    recipientId,
    senderId: params.senderId ?? null,
    type: params.type,
    title: params.title,
    message: params.message,
    data: params.data ?? undefined,
    channels: params.channels ?? ["IN_APP"],
  }));

  await prisma.notification.createMany({ data: data as any });

  // Push to each recipient — fire and forget
  const pushData = {
    type: params.type,
    title: params.title,
    message: params.message,
    data: params.data,
    createdAt: new Date().toISOString(),
  };

  for (const recipientId of params.recipientIds) {
    pushToUser(recipientId, "new-notification", pushData).catch(() => {});
  }
}
