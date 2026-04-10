import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getPusher } from "@/lib/pusher-server";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pusher = getPusher();
  if (!pusher) {
    return NextResponse.json({ error: "Pusher not configured" }, { status: 503 });
  }

  const formData = await req.formData();
  const socketId = formData.get("socket_id") as string;
  const channel = formData.get("channel_name") as string;

  if (!socketId || !channel) {
    return NextResponse.json({ error: "Missing socket_id or channel_name" }, { status: 400 });
  }

  const userId = session.user.id!;
  const tenantId = session.user.tenantId;
  const role = session.user.role;

  // Validate channel access
  if (channel.startsWith("private-user-")) {
    const channelUserId = channel.replace("private-user-", "");
    if (channelUserId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (channel.startsWith("private-tenant-")) {
    const parts = channel.replace("private-tenant-", "").split("-role-");
    const channelTenantId = parts[0];
    const channelRole = parts[1];

    if (channelTenantId !== tenantId) {
      return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
    }
    if (channelRole && channelRole !== role) {
      return NextResponse.json({ error: "Forbidden: role mismatch" }, { status: 403 });
    }
  } else {
    return NextResponse.json({ error: "Unknown channel" }, { status: 403 });
  }

  const authResponse = pusher.authorizeChannel(socketId, channel);
  return NextResponse.json(authResponse);
}
