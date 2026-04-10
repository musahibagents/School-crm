import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";

const createTenantSchema = z.object({
  name: z.string().min(2, "School name must be at least 2 characters"),
  schoolCode: z
    .string()
    .min(2, "School code must be 2–6 characters")
    .max(6, "School code must be 2–6 characters")
    .regex(/^[A-Z]{2,6}$/, "School code must be 2–6 uppercase letters only"),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, or hyphens"),
  subscriptionTier: z.enum(["BASIC", "STANDARD", "PREMIUM"]).default("BASIC"),
  adminName: z.string().min(2, "Admin name is required"),
  adminPhone: z.string().min(1, "Admin phone is required"),
  adminUniqueId: z.string().min(4, "Admin unique ID is required").optional(),
  adminPassword: z.string().min(8, "Password must be at least 8 characters"),
});

// POST /api/v1/admin/tenants — create a new tenant (school)
export async function POST(req: NextRequest) {
  await requireRole(["SUPER_ADMIN"]);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const {
    name,
    schoolCode,
    slug,
    subscriptionTier,
    adminName,
    adminPhone,
    adminUniqueId,
    adminPassword,
  } = parsed.data;

  // Validate uniqueness before transaction
  const checks: Promise<{ id: string } | null>[] = [
    prisma.tenant.findUnique({ where: { slug }, select: { id: true } }),
    prisma.tenant.findUnique({ where: { schoolCode }, select: { id: true } }),
  ];
  if (adminUniqueId) {
    checks.push(
      prisma.user.findUnique({ where: { uniqueId: adminUniqueId }, select: { id: true } })
    );
  }
  const [existingSlug, existingCode, existingUniqueId] = await Promise.all(checks);

  if (existingSlug) {
    return NextResponse.json(
      { error: "A school with this slug already exists" },
      { status: 409 }
    );
  }
  if (existingCode) {
    return NextResponse.json(
      { error: "A school with this school code already exists" },
      { status: 409 }
    );
  }
  if (adminUniqueId && existingUniqueId) {
    return NextResponse.json(
      { error: "Admin unique ID is already in use. Choose a different one." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const currentYear = new Date().getFullYear();
  const academicYearName = `${currentYear}-${String(currentYear + 1).slice(2)}`;
  const academicYearStart = new Date(`${currentYear}-04-01`);
  const academicYearEnd = new Date(`${currentYear + 1}-03-31`);

  type TenantResult = {
    id: string;
    name: string;
    slug: string;
    schoolCode: string;
    subscriptionTier: string;
    subscriptionStatus: string;
    createdAt: Date;
  };

  type AdminResult = {
    id: string;
    uniqueId: string;
    name: string;
    phone: string | null;
  };

  let createdTenant: TenantResult;
  let adminUser: AdminResult;

  try {
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Tenant
      const tenant = await tx.tenant.create({
        data: {
          name,
          slug,
          schoolCode,
          subscriptionTier: subscriptionTier as "BASIC" | "STANDARD" | "PREMIUM",
          subscriptionStatus: "TRIAL",
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          schoolCode: true,
          subscriptionTier: true,
          subscriptionStatus: true,
          createdAt: true,
        },
      });

      // 2. Create main Branch ("Main Campus")
      const branch = await tx.branch.create({
        data: {
          tenantId: tenant.id,
          name: "Main Campus",
          code: "MAIN",
          isMainBranch: true,
          isActive: true,
        },
      });

      // 3. Create current AcademicYear
      await tx.academicYear.create({
        data: {
          tenantId: tenant.id,
          name: academicYearName,
          startDate: academicYearStart,
          endDate: academicYearEnd,
          isCurrent: true,
        },
      });

      // 4. Determine the admin's uniqueId
      //    Use the provided adminUniqueId, or auto-generate one
      let finalUniqueId: string;
      if (adminUniqueId) {
        finalUniqueId = adminUniqueId.toUpperCase();
      } else {
        const sequenceKey = `STAFF_${currentYear}`;
        const seq = await tx.idSequence.upsert({
          where: { tenantId_sequenceKey: { tenantId: tenant.id, sequenceKey } },
          update: { lastValue: { increment: 1 } },
          create: { tenantId: tenant.id, sequenceKey, lastValue: 1 },
        });
        finalUniqueId = `${currentYear}ADM${schoolCode.toUpperCase()}${String(seq.lastValue).padStart(3, "0")}`;
      }

      // 5. Create TENANT_ADMIN User
      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          branchId: branch.id,
          uniqueId: finalUniqueId,
          name: adminName,
          phone: adminPhone,
          passwordHash,
          role: "TENANT_ADMIN",
          mustChangePassword: true,
          isActive: true,
        },
        select: { id: true, uniqueId: true, name: true, phone: true },
      });

      // 6. Create StaffProfile for the admin
      await tx.staffProfile.create({
        data: {
          userId: user.id,
          employeeCode: finalUniqueId,
          designation: "School Administrator",
          department: "Administration",
          joiningDate: new Date(),
          employmentType: "FULL_TIME",
          baseSalary: 0,
        },
      });

      return { tenant, adminUser: user };
    });

    createdTenant = result.tenant;
    adminUser = result.adminUser;
  } catch (err: unknown) {
    console.error("[POST /api/v1/admin/tenants]", err);
    const message = err instanceof Error ? err.message : "Failed to create school";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  return NextResponse.json(
    {
      tenant: createdTenant,
      admin: {
        uniqueId: adminUser.uniqueId,
        name: adminUser.name,
        note: "Password is admin's DOB (DDMMYYYY). Must be changed on first login.",
      },
    },
    { status: 201 }
  );
}

// GET /api/v1/admin/tenants — list tenants with pagination + filters
export async function GET(req: NextRequest) {
  await requireRole(["SUPER_ADMIN"]);

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)));
  const search = searchParams.get("search")?.trim() ?? "";
  const tier = searchParams.get("tier") ?? "";
  const status = searchParams.get("status") ?? "";

  const where: Record<string, unknown> = {};

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { schoolCode: { contains: search.toUpperCase() } },
      { slug: { contains: search.toLowerCase() } },
    ];
  }

  if (tier && ["BASIC", "STANDARD", "PREMIUM", "ENTERPRISE"].includes(tier)) {
    where.subscriptionTier = tier;
  }

  if (status && ["TRIAL", "ACTIVE", "PAST_DUE", "SUSPENDED", "CANCELLED"].includes(status)) {
    where.subscriptionStatus = status;
  }

  const [tenants, total] = await Promise.all([
    prisma.tenant.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        slug: true,
        schoolCode: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            students: true,
            users: true,
            branches: true,
          },
        },
      },
    }),
    prisma.tenant.count({ where }),
  ]);

  return NextResponse.json({
    tenants,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}
