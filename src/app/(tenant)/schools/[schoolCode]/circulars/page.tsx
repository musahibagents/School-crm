import { requireRole } from "@/lib/auth-helpers";
import { CircularsClient } from "./_components/CircularsClient";

interface CircularsPageProps {
  params: Promise<{ schoolCode: string }>;
}

export default async function CircularsPage({ params }: CircularsPageProps) {
  const { schoolCode } = await params;
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"]);

  return (
    <CircularsClient
      schoolCode={schoolCode}
      userRole={session.user.role}
    />
  );
}
