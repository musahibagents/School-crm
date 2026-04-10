import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess, requireSession } from "@/lib/auth-helpers";
import type { EventType } from "@prisma/client";

export async function GET(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    await requireTenantAccess(tenantId);

    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month"); // "2024-03"
    const branchId = searchParams.get("branchId");

    const where: Record<string, unknown> = { tenantId };
    if (branchId) where.branchId = branchId;

    if (month) {
      const [y, m] = month.split("-").map(Number);
      const start = new Date(y!, m! - 1, 1);
      const end = new Date(y!, m!, 1);
      where.startDate = { gte: start, lt: end };
    }

    const [events, holidays] = await Promise.all([
      prisma.calendarEvent.findMany({ where, orderBy: { startDate: "asc" } }),
      prisma.holiday.findMany({
        where: {
          tenantId,
          ...(branchId ? { branchId } : {}),
          ...(month
            ? {
                date: {
                  gte: new Date(`${month}-01`),
                  lt: new Date(
                    `${Number(month.split("-")[0])}-${String(Number(month.split("-")[1]) + 1).padStart(2, "0")}-01`
                  ),
                },
              }
            : {}),
        },
        orderBy: { date: "asc" },
      }),
    ]);

    return NextResponse.json({ events, holidays });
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
      title?: string;
      description?: string;
      startDate?: string;
      endDate?: string;
      allDay?: boolean;
      type?: EventType;
      color?: string;
      branchId?: string;
      classId?: string;
    };

    if (!body.title?.trim() || !body.startDate || !body.type) {
      return NextResponse.json({ error: "title, startDate, and type are required" }, { status: 400 });
    }

    const event = await prisma.calendarEvent.create({
      data: {
        tenantId,
        title: body.title.trim(),
        description: body.description?.trim() ?? null,
        startDate: new Date(body.startDate),
        endDate: body.endDate ? new Date(body.endDate) : null,
        allDay: body.allDay ?? true,
        type: body.type,
        color: body.color ?? null,
        branchId: body.branchId ?? null,
        classId: body.classId ?? null,
        createdById: session.user.id!,
      },
    });

    return NextResponse.json(event, { status: 201 });
  } catch (err) {
    console.error("[Calendar POST]", err);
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

    const existing = await prisma.calendarEvent.findFirst({ where: { id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Event not found" }, { status: 404 });

    await prisma.calendarEvent.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
