import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { OnboardingWizard } from "./onboarding-wizard";

interface Props {
  params: { schoolCode: string };
}

export default async function OnboardingPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      name: true,
      phone: true,
      email: true,
      address: true,
      city: true,
      state: true,
      pincode: true,
      onboardingCompleted: true,
    },
  });

  // If onboarding is already done, go to dashboard
  if (tenant?.onboardingCompleted) {
    redirect(`/schools/${params.schoolCode}/dashboard`);
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <OnboardingWizard
        schoolCode={params.schoolCode}
        initialData={{
          schoolName: tenant?.name ?? "",
          phone: tenant?.phone ?? "",
          email: tenant?.email ?? "",
          address: tenant?.address ?? "",
          city: tenant?.city ?? "",
          state: tenant?.state ?? "",
          pincode: tenant?.pincode ?? "",
        }}
      />
    </div>
  );
}
