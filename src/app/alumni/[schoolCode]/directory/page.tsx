import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import DirectoryClient from "./DirectoryClient";

interface Props {
  params: { schoolCode: string };
  searchParams: { search?: string; year?: string; page?: string };
}

const PAGE_SIZE = 24;

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

export default async function AlumniDirectoryPage({ params, searchParams }: Props) {
  const { schoolCode } = params;

  const tenant = await prisma.tenant.findFirst({
    where: { schoolCode: { equals: schoolCode, mode: "insensitive" } },
    select: { id: true, name: true },
  });

  if (!tenant) notFound();

  const search = searchParams.search?.trim() ?? "";
  const graduationYear = searchParams.year ? parseInt(searchParams.year, 10) : undefined;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10));
  const skip = (page - 1) * PAGE_SIZE;

  const where = {
    tenantId: tenant.id,
    isVerified: true,
    ...(graduationYear ? { graduationYear } : {}),
    ...(search
      ? { student: { name: { contains: search, mode: "insensitive" as const } } }
      : {}),
  };

  const [total, alumni, graduationYears] = await Promise.all([
    prisma.alumniProfile.count({ where }),
    prisma.alumniProfile.findMany({
      where,
      select: {
        id: true,
        graduationYear: true,
        currentInstitution: true,
        currentCity: true,
        linkedInUrl: true,
        currentOccupation: true,
        student: { select: { name: true } },
      },
      orderBy: [{ graduationYear: "desc" }, { registeredAt: "desc" }],
      skip,
      take: PAGE_SIZE,
    }),
    // Distinct graduation years for the filter dropdown
    prisma.alumniProfile.groupBy({
      by: ["graduationYear"],
      where: { tenantId: tenant.id, isVerified: true },
      orderBy: { graduationYear: "desc" },
    }),
  ]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  // Sanitise alumni — never expose private fields
  const publicAlumni = alumni.map((a) => ({
    id: a.id,
    name: a.student.name,
    graduationYear: a.graduationYear,
    currentInstitution: a.currentInstitution,
    currentCity: a.currentCity,
    linkedInUrl: a.linkedInUrl,
    currentOccupation: a.currentOccupation,
    initials: getInitials(a.student.name),
  }));

  return (
    <DirectoryClient
      schoolCode={schoolCode}
      schoolName={tenant.name}
      alumni={publicAlumni}
      graduationYears={graduationYears.map((r) => r.graduationYear)}
      total={total}
      page={page}
      totalPages={totalPages}
      currentSearch={search}
      currentYear={graduationYear ?? null}
    />
  );
}
