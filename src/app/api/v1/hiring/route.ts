import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";
import type { HiringStage } from "@prisma/client";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const stage = searchParams.get("stage") as HiringStage | null;
    const search = searchParams.get("search");

    const where: Record<string, unknown> = { tenantId };
    if (stage) where.stage = stage;
    if (search) {
      where.OR = [
        { applicantName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
      ];
    }

    const applications = await prisma.hiringApplication.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ applications });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireSession();
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      applicantName?: string;
      phone?: string;
      email?: string;
      qualification?: string;
      specialization?: string;
      experienceYears?: number;
      resumeUrl?: string;
      branchId?: string;
    };

    if (!body.applicantName?.trim() || !body.phone?.trim() || !body.qualification?.trim() || !body.specialization?.trim()) {
      return NextResponse.json({ error: "applicantName, phone, qualification, and specialization are required" }, { status: 400 });
    }

    const app = await prisma.hiringApplication.create({
      data: {
        tenantId,
        applicantName: body.applicantName.trim(),
        phone: body.phone.trim(),
        email: body.email?.trim() ?? null,
        qualification: body.qualification.trim(),
        specialization: body.specialization.trim(),
        experienceYears: body.experienceYears ?? 0,
        resumeUrl: body.resumeUrl ?? null,
        branchId: body.branchId ?? null,
      },
    });

    return NextResponse.json(app, { status: 201 });
  } catch (err) {
    console.error("[Hiring POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireSession();
    await requireTenantAccess(tenantId);

    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const existing = await prisma.hiringApplication.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Application not found" }, { status: 404 });

    const body = (await req.json()) as {
      stage?: HiringStage;
      interviewDate?: string;
      interviewNotes?: string;
      applicantName?: string;
      phone?: string;
      email?: string;
    };

    const updated = await prisma.hiringApplication.update({
      where: { id },
      data: {
        ...(body.stage ? { stage: body.stage } : {}),
        ...(body.interviewDate ? { interviewDate: new Date(body.interviewDate) } : {}),
        ...(body.interviewNotes !== undefined ? { interviewNotes: body.interviewNotes } : {}),
        ...(body.applicantName?.trim() ? { applicantName: body.applicantName.trim() } : {}),
        ...(body.phone?.trim() ? { phone: body.phone.trim() } : {}),
        ...(body.email !== undefined ? { email: body.email?.trim() || null } : {}),
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[Hiring PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireSession();
    await requireTenantAccess(tenantId);

    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const existing = await prisma.hiringApplication.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Application not found" }, { status: 404 });

    await prisma.hiringApplication.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
