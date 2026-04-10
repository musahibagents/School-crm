import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";
import crypto from "crypto";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const qrCodes = await prisma.qRCode.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ qrCodes });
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
      label?: string;
      branchId?: string;
    };

    if (!body.label?.trim()) {
      return NextResponse.json({ error: "label is required" }, { status: 400 });
    }

    const code = `QR_${tenantId.slice(-4)}_${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

    const qrCode = await prisma.qRCode.create({
      data: {
        tenantId,
        label: body.label.trim(),
        code,
        branchId: body.branchId ?? null,
        isActive: true,
      },
    });

    return NextResponse.json(qrCode, { status: 201 });
  } catch (err) {
    console.error("[QR Codes POST]", err);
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

    const existing = await prisma.qRCode.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "QR code not found" }, { status: 404 });

    const body = (await req.json()) as {
      label?: string;
      isActive?: boolean;
    };

    const updated = await prisma.qRCode.update({
      where: { id },
      data: {
        ...(body.label?.trim() ? { label: body.label.trim() } : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    const existing = await prisma.qRCode.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "QR code not found" }, { status: 404 });

    await prisma.qRCode.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
