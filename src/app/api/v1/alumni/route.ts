import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/v1/alumni?schoolCode=&graduationYear=&search= — public verified alumni list
// NEVER returns: email, password, admissionNumber, dateOfBirth, studentId
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const schoolCode = searchParams.get("schoolCode");
  const graduationYearParam = searchParams.get("graduationYear");
  const search = searchParams.get("search")?.trim() ?? "";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") ?? "24", 10)));

  if (!schoolCode) {
    return NextResponse.json({ error: "schoolCode is required" }, { status: 400 });
  }

  // Resolve tenant
  const tenant = await prisma.tenant.findFirst({
    where: { schoolCode: { equals: schoolCode, mode: "insensitive" } },
    select: { id: true, name: true },
  });

  if (!tenant) {
    return NextResponse.json({ error: "School not found" }, { status: 404 });
  }

  const graduationYear = graduationYearParam ? parseInt(graduationYearParam, 10) : undefined;

  const where = {
    tenantId: tenant.id,
    isVerified: true,
    ...(graduationYear ? { graduationYear } : {}),
    ...(search
      ? {
          student: {
            name: { contains: search, mode: "insensitive" as const },
          },
        }
      : {}),
  };

  const [total, alumni] = await Promise.all([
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
        registeredAt: true,
        student: {
          select: {
            name: true,
            // NEVER expose: admissionNumber, dateOfBirth, id
          },
        },
      },
      orderBy: [{ graduationYear: "desc" }, { registeredAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  // Sanitise output — shape the response cleanly
  const items = alumni.map((a) => ({
    id: a.id,
    name: a.student.name,
    graduationYear: a.graduationYear,
    currentInstitution: a.currentInstitution,
    currentCity: a.currentCity,
    linkedInUrl: a.linkedInUrl,
    currentOccupation: a.currentOccupation,
  }));

  return NextResponse.json({
    alumni: items,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    schoolName: tenant.name,
  });
}
