import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/auth-helpers";
import { requireSession } from "@/lib/auth-helpers";
import type { AdmissionStage } from "@prisma/client";

const VALID_STAGES: AdmissionStage[] = [
  "INQUIRY",
  "DOCUMENT_COLLECTION",
  "ENTRANCE_TEST",
  "INTERVIEW",
  "OFFER_MADE",
  "ADMISSION_CONFIRMED",
  "ENROLLED",
  "DROPPED",
];

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) return NextResponse.json({ error: "Missing tenant" }, { status: 400 });

  try {
    const session = await requireSession();
    await requireTenantAccess(tenantId);

    const body = (await req.json()) as { stage?: string };
    const newStage = body.stage as AdmissionStage | undefined;

    if (!newStage || !VALID_STAGES.includes(newStage)) {
      return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
    }

    const inquiry = await prisma.admissionInquiry.findFirst({
      where: { id: params.id, tenantId },
    });

    if (!inquiry) {
      return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    }

    const previousStage = inquiry.stage;

    const updated = await prisma.admissionInquiry.update({
      where: { id: params.id },
      data: {
        stage: newStage,
        activities: {
          create: {
            action: "stage_changed",
            description: `Stage changed from ${previousStage} to ${newStage}`,
            performedById: session.user.id!,
            previousStage,
            newStage,
          },
        },
      },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
