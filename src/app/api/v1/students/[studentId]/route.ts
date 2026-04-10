import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";

export async function GET(
  req: NextRequest,
  { params }: { params: { studentId: string } }
) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const student = await prisma.student.findFirst({
      where: { id: params.studentId, tenantId },
      include: {
        class: { select: { id: true, name: true, numericGrade: true } },
        section: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        guardianStudents: {
          include: {
            guardian: {
              include: {
                user: {
                  select: { id: true, name: true, phone: true, email: true, uniqueId: true },
                },
              },
            },
          },
        },
        _count: {
          select: { marks: true, attendances: true, certificates: true, leaveApplications: true },
        },
      },
    });

    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

    return NextResponse.json({ student });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { studentId: string } }
) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireSession();
    await requireTenantAccess(tenantId);

    const existing = await prisma.student.findFirst({
      where: { id: params.studentId, tenantId },
    });
    if (!existing) return NextResponse.json({ error: "Student not found" }, { status: 404 });

    const body = (await req.json()) as {
      name?: string;
      dateOfBirth?: string;
      gender?: string;
      classId?: string;
      sectionId?: string;
      branchId?: string;
      rollNumber?: string;
      boardType?: string;
      status?: string;
      address?: string;
      bloodGroup?: string;
      previousSchool?: string;
      transportMode?: string;
      medicalConditions?: string;
    };

    const updated = await prisma.student.update({
      where: { id: params.studentId },
      data: {
        ...(body.name?.trim() ? { name: body.name.trim() } : {}),
        ...(body.dateOfBirth ? { dateOfBirth: new Date(body.dateOfBirth) } : {}),
        ...(body.gender ? { gender: body.gender as "MALE" | "FEMALE" | "OTHER" } : {}),
        ...(body.classId ? { classId: body.classId } : {}),
        ...(body.sectionId !== undefined ? { sectionId: body.sectionId || null } : {}),
        ...(body.branchId ? { branchId: body.branchId } : {}),
        ...(body.rollNumber !== undefined ? { rollNumber: body.rollNumber || null } : {}),
        ...(body.boardType ? { boardType: body.boardType as "CBSE" | "ICSE" | "STATE" | "IB" | "IGCSE" } : {}),
        ...(body.status ? { status: body.status as "ACTIVE" | "INACTIVE" | "GRADUATED" | "TRANSFERRED" } : {}),
        ...(body.address !== undefined ? { address: body.address || null } : {}),
        ...(body.bloodGroup !== undefined ? { bloodGroup: body.bloodGroup || null } : {}),
        ...(body.previousSchool !== undefined ? { previousSchool: body.previousSchool || null } : {}),
      } as any,
      include: {
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ student: updated });
  } catch (err) {
    console.error("[Student PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
