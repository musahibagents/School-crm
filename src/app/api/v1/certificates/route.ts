import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";
import type { CertificateType } from "@prisma/client";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    const type = searchParams.get("type") as CertificateType | null;

    const certificates = await prisma.certificate.findMany({
      where: {
        tenantId,
        ...(studentId ? { studentId } : {}),
        ...(type ? { type } : {}),
      },
      include: {
        student: { select: { id: true, name: true, admissionNumber: true, class: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ certificates });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    const session = await requireSession();
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as {
      studentId?: string;
      type?: CertificateType;
      title?: string;
      issuedDate?: string;
      fileUrl?: string;
      templateId?: string;
    };

    if (!body.studentId || !body.type || !body.title?.trim() || !body.issuedDate) {
      return NextResponse.json({ error: "studentId, type, title, and issuedDate are required" }, { status: 400 });
    }

    // Verify student belongs to tenant
    const student = await prisma.student.findFirst({ where: { id: body.studentId, tenantId } });
    if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

    const certificate = await prisma.certificate.create({
      data: {
        tenantId,
        studentId: body.studentId,
        type: body.type,
        title: body.title.trim(),
        issuedDate: new Date(body.issuedDate),
        issuedById: session.user.id!,
        fileUrl: body.fileUrl ?? null,
        templateId: body.templateId ?? null,
      },
      include: {
        student: { select: { id: true, name: true, admissionNumber: true } },
      },
    });

    return NextResponse.json(certificate, { status: 201 });
  } catch (err) {
    console.error("[Certificates POST]", err);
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

    const existing = await prisma.certificate.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Certificate not found" }, { status: 404 });

    await prisma.certificate.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
