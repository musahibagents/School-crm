import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      subjectId?: string;
      staffProfileId?: string;
      sectionId?: string;
      academicYearId?: string;
    };

    if (!body.subjectId || !body.staffProfileId || !body.academicYearId) {
      return NextResponse.json(
        { error: "subjectId, staffProfileId, and academicYearId are required" },
        { status: 400 }
      );
    }

    // Verify the subject belongs to this tenant
    const subject = await prisma.subject.findFirst({ where: { id: body.subjectId, tenantId } });
    if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

    // Verify staff belongs to this tenant
    const staff = await prisma.staffProfile.findFirst({
      where: { id: body.staffProfileId, user: { tenantId } },
    });
    if (!staff) return NextResponse.json({ error: "Staff not found" }, { status: 404 });

    const assignment = await prisma.subjectAssignment.upsert({
      where: {
        subjectId_staffProfileId_academicYearId: {
          subjectId: body.subjectId,
          staffProfileId: body.staffProfileId,
          academicYearId: body.academicYearId,
        },
      },
      update: {
        sectionId: body.sectionId ?? null,
      },
      create: {
        subjectId: body.subjectId,
        staffProfileId: body.staffProfileId,
        academicYearId: body.academicYearId,
        sectionId: body.sectionId ?? null,
      },
      include: {
        subject: { select: { id: true, name: true } },
        staffProfile: { include: { user: { select: { id: true, name: true } } } },
      },
    });

    return NextResponse.json(assignment, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Assignment ID required" }, { status: 400 });

    await prisma.subjectAssignment.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
