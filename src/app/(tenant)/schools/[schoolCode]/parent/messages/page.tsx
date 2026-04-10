import { requireRole } from "@/lib/auth-helpers";
import { ParentMessagesClient } from "./_components/ParentMessagesClient";

interface ParentMessagesPageProps {
  params: Promise<{ schoolCode: string }>;
}

export default async function ParentMessagesPage({ params }: ParentMessagesPageProps) {
  const { schoolCode } = await params;
  const session = await requireRole(["PARENT"]);

  return (
    <ParentMessagesClient
      schoolCode={schoolCode}
      currentUserId={session.user.id!}
      currentUserName={session.user.name ?? ""}
    />
  );
}
