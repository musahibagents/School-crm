import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import NotificationList from "./_components/NotificationList";
import SendNotificationDialog from "./_components/SendNotificationDialog";

interface Props {
  params: { schoolCode: string };
}

export default async function NotificationsPage({ params }: Props) {
  const session = await requireRole([
    "TENANT_ADMIN",
    "PROFESSOR",
    "SUPPORT_STAFF",
  ]);
  const tenantId = session.user.tenantId!;
  const role = session.user.role;
  const userId = session.user.id!;

  if (!tenantId) redirect("/login");

  const notifications = await prisma.notification.findMany({
    where: { tenantId, recipientId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const serialized = notifications.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    isRead: n.isRead,
    channels: n.channels,
    createdAt: n.createdAt.toISOString(),
  }));

  const isAdmin = role === "TENANT_ADMIN";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display text-foreground">Notifications</h1>
        {isAdmin && <SendNotificationDialog schoolCode={params.schoolCode} />}
      </div>
      <NotificationList notifications={serialized} />
    </div>
  );
}
