import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AlumniAdminClient from "./AlumniAdminClient";

interface Props {
  params: { schoolCode: string };
  searchParams: { tab?: string };
}

export default async function AlumniAdminPage({ params, searchParams }: Props) {
  const session = await requireRole(["TENANT_ADMIN"]);
  const { tenantId } = session.user;

  if (!tenantId) redirect("/login");

  const tab = searchParams.tab ?? "pending";

  const whereByTab = {
    pending: { tenantId, isVerified: false },
    verified: { tenantId, isVerified: true },
    all: { tenantId },
  } as const;

  const filter = whereByTab[tab as keyof typeof whereByTab] ?? whereByTab.all;

  const [pendingCount, verifiedCount, alumni] = await Promise.all([
    prisma.alumniProfile.count({ where: { tenantId, isVerified: false } }),
    prisma.alumniProfile.count({ where: { tenantId, isVerified: true } }),
    prisma.alumniProfile.findMany({
      where: filter,
      include: {
        student: {
          select: {
            name: true,
            admissionNumber: true,
            dateOfBirth: true,
            class: { select: { name: true } },
            branch: { select: { name: true } },
            admissionDate: true,
          },
        },
      },
      orderBy: { registeredAt: "desc" },
      take: 100,
    }),
  ]);

  return (
    <AlumniAdminClient
      schoolCode={params.schoolCode}
      activeTab={tab as "pending" | "verified" | "all"}
      pendingCount={pendingCount}
      verifiedCount={verifiedCount}
      alumni={alumni.map((a) => ({
        id: a.id,
        graduationYear: a.graduationYear,
        currentInstitution: a.currentInstitution,
        currentCity: a.currentCity,
        linkedInUrl: a.linkedInUrl,
        isVerified: a.isVerified,
        selfRegistered: a.selfRegistered,
        registeredAt: a.registeredAt.toISOString(),
        verifiedAt: a.verifiedAt?.toISOString() ?? null,
        student: {
          name: a.student.name,
          admissionNumber: a.student.admissionNumber,
          className: a.student.class?.name ?? null,
          branchName: a.student.branch?.name ?? null,
          admissionDate: a.student.admissionDate.toISOString().split("T")[0]!,
        },
      }))}
    />
  );
}
