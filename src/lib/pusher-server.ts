import Pusher from "pusher";

let pusherInstance: Pusher | null = null;

export function getPusher(): Pusher | null {
  if (!process.env.PUSHER_APP_ID || !process.env.PUSHER_KEY || !process.env.PUSHER_SECRET || !process.env.PUSHER_CLUSTER) {
    return null;
  }

  if (!pusherInstance) {
    pusherInstance = new Pusher({
      appId: process.env.PUSHER_APP_ID,
      key: process.env.PUSHER_KEY,
      secret: process.env.PUSHER_SECRET,
      cluster: process.env.PUSHER_CLUSTER,
      useTLS: true,
    });
  }

  return pusherInstance;
}

/**
 * Send a real-time notification to a specific user.
 * Channel: `private-user-{userId}`
 * Silently fails if Pusher is not configured.
 */
export async function pushToUser(userId: string, event: string, data: Record<string, unknown>) {
  const pusher = getPusher();
  if (!pusher) return;
  try {
    await pusher.trigger(`private-user-${userId}`, event, data);
  } catch (err) {
    console.error("[Pusher] Failed to send to user:", err);
  }
}

/**
 * Send a real-time notification to all users in a tenant.
 * Channel: `private-tenant-{tenantId}`
 */
export async function pushToTenant(tenantId: string, event: string, data: Record<string, unknown>) {
  const pusher = getPusher();
  if (!pusher) return;
  try {
    await pusher.trigger(`private-tenant-${tenantId}`, event, data);
  } catch (err) {
    console.error("[Pusher] Failed to send to tenant:", err);
  }
}

/**
 * Send a real-time notification to a specific role in a tenant.
 * Channel: `private-tenant-{tenantId}-role-{role}`
 */
export async function pushToRole(tenantId: string, role: string, event: string, data: Record<string, unknown>) {
  const pusher = getPusher();
  if (!pusher) return;
  try {
    await pusher.trigger(`private-tenant-${tenantId}-role-${role}`, event, data);
  } catch (err) {
    console.error("[Pusher] Failed to send to role:", err);
  }
}
