import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";
import type { AdmissionSource, AdmissionStage, BoardType } from "@prisma/client";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const targetClass = searchParams.get("targetClass");
    const stage = searchParams.get("stage") as AdmissionStage | null;

    const inquiries = await prisma.admissionInquiry.findMany({
      where: {
        tenantId,
        ...(targetClass ? { targetClass: { contains: targetClass, mode: "insensitive" } } : {}),
        ...(stage ? { stage } : {}),
      },
      include: {
        activities: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ inquiries });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      studentName?: string;
      dateOfBirth?: string;
      targetClass?: string;
      boardType?: BoardType;
      parentName?: string;
      parentPhone?: string;
      parentEmail?: string;
      previousSchool?: string;
      source?: AdmissionSource;
      branchId?: string;
      notes?: string;
      priority?: "LOW" | "MEDIUM" | "HIGH";
    };

    if (!body.studentName?.trim() || !body.targetClass?.trim() || !body.parentName?.trim() || !body.parentPhone?.trim()) {
      return NextResponse.json(
        { error: "studentName, targetClass, parentName, and parentPhone are required" },
        { status: 400 }
      );
    }

    const inquiry = await prisma.admissionInquiry.create({
      data: {
        tenantId,
        branchId: body.branchId ?? null,
        studentName: body.studentName.trim(),
        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        targetClass: body.targetClass.trim(),
        boardType: body.boardType ?? null,
        parentName: body.parentName.trim(),
        parentPhone: body.parentPhone.trim(),
        parentEmail: body.parentEmail?.trim() ?? null,
        previousSchool: body.previousSchool?.trim() ?? null,
        source: body.source ?? "WALK_IN",
        stage: "INQUIRY",
        priority: body.priority ?? "MEDIUM",
        notes: body.notes?.trim() ?? null,
      },
    });

    return NextResponse.json(inquiry, { status: 201 });
  } catch (err) {
    console.error("[Admissions POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
