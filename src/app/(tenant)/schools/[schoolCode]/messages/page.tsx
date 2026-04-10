import { requireRole } from "@/lib/auth-helpers";
import { MessagesClient } from "./_components/MessagesClient";

interface MessagesPageProps {
  params: Promise<{ schoolCode: string }>;
}

export default async function MessagesPage({ params }: MessagesPageProps) {
  const { schoolCode } = await params;
  const session = await requireRole(["PROFESSOR", "TENANT_ADMIN"]);

  return (
    <MessagesClient
      schoolCode={schoolCode}
      currentUserId={session.user.id!}
      currentUserName={session.user.name ?? ""}
      currentUserRole={session.user.role}
    />
  );
}
