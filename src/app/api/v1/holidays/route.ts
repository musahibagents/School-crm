import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";
import type { HolidayType } from "@prisma/client";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const year = searchParams.get("year"); // e.g. "2024"
    const branchId = searchParams.get("branchId");

    const where: Record<string, unknown> = { tenantId };
    if (branchId) where.branchId = branchId;
    if (year) {
      where.date = {
        gte: new Date(`${year}-01-01`),
        lt: new Date(`${Number(year) + 1}-01-01`),
      };
    }

    const holidays = await prisma.holiday.findMany({
      where,
      orderBy: { date: "asc" },
    });

    return NextResponse.json({ holidays });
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
      name?: string;
      date?: string;
      type?: HolidayType;
      branchId?: string;
      isRecurring?: boolean;
      description?: string;
    };

    if (!body.name?.trim() || !body.date || !body.type) {
      return NextResponse.json({ error: "name, date, and type are required" }, { status: 400 });
    }

    const holiday = await prisma.holiday.create({
      data: {
        tenantId,
        name: body.name.trim(),
        date: new Date(body.date),
        type: body.type,
        branchId: body.branchId ?? null,
        isRecurring: body.isRecurring ?? false,
        description: body.description?.trim() ?? null,
      },
    });

    return NextResponse.json(holiday, { status: 201 });
  } catch (err) {
    console.error("[Holidays POST]", err);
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

    const existing = await prisma.holiday.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Holiday not found" }, { status: 404 });

    const body = (await req.json()) as {
      name?: string;
      date?: string;
      type?: HolidayType;
      isRecurring?: boolean;
      description?: string;
    };

    const updated = await prisma.holiday.update({
      where: { id },
      data: {
        ...(body.name?.trim() ? { name: body.name.trim() } : {}),
        ...(body.date ? { date: new Date(body.date) } : {}),
        ...(body.type ? { type: body.type } : {}),
        ...(typeof body.isRecurring === "boolean" ? { isRecurring: body.isRecurring } : {}),
        ...(body.description !== undefined ? { description: body.description?.trim() ?? null } : {}),
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[Holidays PATCH]", err);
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

    const existing = await prisma.holiday.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Holiday not found" }, { status: 404 });

    await prisma.holiday.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
