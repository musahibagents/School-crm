import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

const VALID_LEAVE_TYPES = [
  "MEDICAL",
  "CASUAL",
  "PRIVILEGE",
  "MATERNITY",
  "PATERNITY",
  "BEREAVEMENT",
  "UNPAID",
] as const;

const leavePolicySchema = z.object({
  leaveType: z.enum(VALID_LEAVE_TYPES),
  maxDaysPerYear: z.number().int().min(0).max(365),
  carryForward: z.boolean(),
  allowHalfDay: z.boolean(),
});

const bulkPolicySchema = z.object({
  policies: z.array(leavePolicySchema).min(1),
});

// GET /api/v1/settings/leave-policy — list all leave policies for tenant
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "leave:manage_policy")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantId = session.user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  const policies = await prisma.leavePolicy.findMany({
    where: { tenantId },
    orderBy: { leaveType: "asc" },
  });

  return NextResponse.json({ policies });
}

// POST /api/v1/settings/leave-policy — upsert leave policies (bulk)
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "leave:manage_policy")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantId = session.user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = bulkPolicySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const results = await prisma.$transaction(
    parsed.data.policies.map((policy) =>
      prisma.leavePolicy.upsert({
        where: {
          tenantId_leaveType: {
            tenantId,
            leaveType: policy.leaveType,
          },
        },
        update: {
          maxDaysPerYear: policy.maxDaysPerYear,
          carryForward: policy.carryForward,
          allowHalfDay: policy.allowHalfDay,
        },
        create: {
          tenantId,
          leaveType: policy.leaveType,
          maxDaysPerYear: policy.maxDaysPerYear,
          carryForward: policy.carryForward,
          allowHalfDay: policy.allowHalfDay,
        },
      })
    )
  );

  return NextResponse.json({ success: true, policies: results });
}
