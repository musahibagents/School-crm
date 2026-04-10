import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Public API — returns basic school info for the admission form header
export async function GET(
  _request: Request,
  { params }: { params: { schoolCode: string } }
) {
  const tenant = await prisma.tenant.findUnique({
    where: { schoolCode: params.schoolCode.toUpperCase() },
    select: {
      name: true,
      slug: true,
      schoolCode: true,
      isActive: true,
    },
  });

  if (!tenant || !tenant.isActive) {
    return NextResponse.json({ error: "School not found" }, { status: 404 });
  }

  return NextResponse.json({
    name: tenant.name,
    schoolCode: tenant.schoolCode,
    slug: tenant.slug,
  });
}
