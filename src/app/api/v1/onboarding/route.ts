import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const onboardingSchema = z.discriminatedUnion("step", [
  z.object({
    step: z.literal("school-profile"),
    schoolName: z.string().min(1, "School name is required"),
    phone: z.string().min(1, "Phone number is required"),
    email: z.string().email("Valid email is required"),
    address: z.string().min(1, "Address is required"),
    city: z.string().min(1, "City is required"),
    state: z.string().min(1, "State is required"),
    pincode: z.string().min(6, "Valid 6-digit pincode is required").max(6),
  }),
  z.object({
    step: z.literal("academic-year"),
    academicYearName: z.string().min(1, "Academic year name is required"),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    board: z.string().min(1, "Board is required"),
  }),
  z.object({
    step: z.literal("classes"),
    classes: z
      .array(
        z.object({
          name: z.string().min(1),
          sections: z.array(z.string().min(1)).min(1),
        })
      )
      .min(1, "At least one class is required"),
  }),
  z.object({
    step: z.literal("complete"),
  }),
]);

// GET — check onboarding status
export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "TENANT_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantId = session.user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not resolved" }, { status: 400 });
  }

  const [tenant, yearCount, classCount] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, phone: true, city: true, onboardingCompleted: true },
    }),
    prisma.academicYear.count({ where: { tenantId } }),
    prisma.class.count({ where: { tenantId } }),
  ]);

  return NextResponse.json({
    completed: tenant?.onboardingCompleted ?? false,
    hasProfile: !!(tenant?.phone && tenant?.city),
    hasAcademicYear: yearCount > 0,
    hasClasses: classCount > 0,
  });
}

// POST — save onboarding step
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TENANT_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantId = session.user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "Tenant not resolved" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { step } = parsed.data;

  if (step === "school-profile") {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        name: parsed.data.schoolName,
        phone: parsed.data.phone,
        email: parsed.data.email,
        address: parsed.data.address,
        city: parsed.data.city,
        state: parsed.data.state,
        pincode: parsed.data.pincode,
      },
    });

    return NextResponse.json({ success: true });
  }

  if (step === "academic-year") {
    const { academicYearName, startDate, endDate, board } = parsed.data;

    // Store board preference on tenant for later use when creating classes
    await prisma.academicYear.create({
      data: {
        tenantId,
        name: academicYearName,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        isCurrent: true,
      },
    });

    return NextResponse.json({ success: true });
  }

  if (step === "classes") {
    const { classes } = parsed.data;

    // Get current academic year
    const currentYear = await prisma.academicYear.findFirst({
      where: { tenantId, isCurrent: true },
      select: { id: true },
    });

    if (!currentYear) {
      return NextResponse.json(
        { error: "Create an academic year first" },
        { status: 400 }
      );
    }

    // Get or create main branch
    let mainBranch = await prisma.branch.findFirst({
      where: { tenantId, isMainBranch: true },
      select: { id: true },
    });

    if (!mainBranch) {
      mainBranch = await prisma.branch.create({
        data: {
          tenantId,
          name: "Main Branch",
          code: "MAIN",
          isMainBranch: true,
        },
        select: { id: true },
      });
    }

    for (const cls of classes) {
      const createdClass = await prisma.class.create({
        data: {
          tenantId,
          academicYearId: currentYear.id,
          branchId: mainBranch.id,
          name: cls.name,
          numericGrade: parseInt(cls.name.replace(/\D/g, "")) || 0,
          boardType: "CBSE",
        },
      });

      // Create sections for this class
      for (const sectionName of cls.sections) {
        await prisma.section.create({
          data: {
            classId: createdClass.id,
            name: sectionName,
          },
        });
      }
    }

    return NextResponse.json({ success: true });
  }

  if (step === "complete") {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { onboardingCompleted: true },
    });

    return NextResponse.json({ success: true, completed: true });
  }

  return NextResponse.json({ error: "Unknown step" }, { status: 400 });
}
