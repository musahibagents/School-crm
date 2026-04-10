import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { z } from "zod";

const patchStaffSchema = z.object({
  // User fields
  name: z.string().min(2).optional(),
  email: z.string().email().nullable().optional(),
  phone: z.string().min(10).max(10).optional(),
  // StaffProfile fields
  designation: z
    .enum(["PRINCIPAL", "VICE_PRINCIPAL", "HOD", "PROFESSOR", "SUPPORT_STAFF"])
    .optional(),
  department: z.string().nullable().optional(),
  qualification: z.string().nullable().optional(),
  specializations: z.array(z.string()).optional(),
  employmentType: z
    .enum(["FULL_TIME", "PART_TIME", "CONTRACT", "VISITING"])
    .optional(),
  baseSalary: z.number().min(0).optional(),
  salaryComponents: z.record(z.number()).nullable().optional(),
  bankAccountNo: z.string().nullable().optional(),
  bankName: z.string().nullable().optional(),
  ifscCode: z.string().nullable().optional(),
  panNumber: z.string().nullable().optional(),
});

// GET /api/v1/staff/[staffId] — fetch single staff profile
export async function GET(
  _req: NextRequest,
  { params }: { params: { staffId: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { staffId } = params;
  const role = session.user.role;
  const tenantId = session.user.tenantId;

  // Permission: TENANT_ADMIN / SUPER_ADMIN or the staff member themselves
  const isAdmin = can(role, "staff:read");
  const isSelf = session.user.id === staffId;
  if (!isAdmin && !isSelf) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const staffProfile = await prisma.staffProfile.findFirst({
    where: {
      userId: staffId,
      ...(role !== "SUPER_ADMIN" ? { user: { tenantId } } : {}),
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          uniqueId: true,
          role: true,
          isActive: true,
          dateOfBirth: true,
          photoUrl: true,
          gender: true,
          address: true,
          city: true,
        },
      },
      subjectAssignments: {
        include: {
          subject: {
            select: {
              id: true,
              name: true,
              code: true,
              class: { select: { id: true, name: true } },
            },
          },
        },
      },
      mentorClass: {
        select: {
          id: true,
          name: true,
          numericGrade: true,
          sections: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!staffProfile) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  return NextResponse.json({ staff: staffProfile });
}

// PATCH /api/v1/staff/[staffId] — update staff profile + user fields
export async function PATCH(
  req: NextRequest,
  { params }: { params: { staffId: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "staff:update")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { staffId } = params;
  const tenantId = session.user.tenantId;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = patchStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Verify staff exists and belongs to this tenant
  const existing = await prisma.staffProfile.findFirst({
    where: {
      userId: staffId,
      user: { tenantId },
    },
    select: { id: true, userId: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  const {
    name,
    email,
    phone,
    designation,
    department,
    qualification,
    specializations,
    employmentType,
    baseSalary,
    salaryComponents,
    bankAccountNo,
    bankName,
    ifscCode,
    panNumber,
  } = parsed.data;

  // Build user update data
  const userUpdate: Record<string, unknown> = {};
  if (name !== undefined) userUpdate.name = name;
  if (email !== undefined) userUpdate.email = email;
  if (phone !== undefined) userUpdate.phone = phone;

  // Build staff profile update data
  const staffUpdate: Record<string, unknown> = {};
  if (designation !== undefined) staffUpdate.designation = designation;
  if (department !== undefined) staffUpdate.department = department;
  if (qualification !== undefined) staffUpdate.qualification = qualification;
  if (specializations !== undefined) staffUpdate.specializations = specializations;
  if (employmentType !== undefined) staffUpdate.employmentType = employmentType;
  if (baseSalary !== undefined) staffUpdate.baseSalary = baseSalary;
  if (salaryComponents !== undefined) staffUpdate.salaryComponents = salaryComponents;
  if (bankAccountNo !== undefined) staffUpdate.bankAccountNo = bankAccountNo;
  if (bankName !== undefined) staffUpdate.bankName = bankName;
  if (ifscCode !== undefined) staffUpdate.ifscCode = ifscCode;
  if (panNumber !== undefined) staffUpdate.panNumber = panNumber;

  if (Object.keys(userUpdate).length === 0 && Object.keys(staffUpdate).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  // Check email uniqueness if email is being changed
  if (email !== undefined && email !== null) {
    const emailExists = await prisma.user.findFirst({
      where: {
        email,
        id: { not: staffId },
      },
    });
    if (emailExists) {
      return NextResponse.json(
        { error: "Email already in use by another user" },
        { status: 409 }
      );
    }
  }

  const [updatedUser, updatedProfile] = await prisma.$transaction([
    ...(Object.keys(userUpdate).length > 0
      ? [prisma.user.update({ where: { id: staffId }, data: userUpdate })]
      : [prisma.user.findUnique({ where: { id: staffId } })]),
    ...(Object.keys(staffUpdate).length > 0
      ? [
          prisma.staffProfile.update({
            where: { userId: staffId },
            data: staffUpdate,
          }),
        ]
      : [prisma.staffProfile.findFirst({ where: { userId: staffId } })]),
  ]);

  return NextResponse.json({
    message: "Staff updated successfully",
    user: updatedUser,
    staffProfile: updatedProfile,
  });
}

// DELETE /api/v1/staff/[staffId] — hard delete (only if no deps)
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { staffId: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session.user.role, "staff:delete")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { staffId } = params;
  const tenantId = session.user.tenantId;

  // Verify staff exists and belongs to this tenant
  const staffProfile = await prisma.staffProfile.findFirst({
    where: {
      userId: staffId,
      user: { tenantId },
    },
    select: { id: true, userId: true },
  });

  if (!staffProfile) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  // Check for dependent records
  const [marksCount, timetableCount, attendanceCount] = await Promise.all([
    prisma.mark.count({
      where: { enteredById: staffId },
    }),
    prisma.timetableSlot.count({
      where: { staffProfileId: staffProfile.id },
    }),
    prisma.staffAttendance.count({
      where: { staffProfileId: staffProfile.id },
    }),
  ]);

  if (marksCount > 0) {
    return NextResponse.json(
      { error: "Staff has mark entries, cannot delete. Consider deactivating instead." },
      { status: 409 }
    );
  }

  if (timetableCount > 0) {
    return NextResponse.json(
      { error: "Staff has timetable assignments, deactivate instead." },
      { status: 409 }
    );
  }

  if (attendanceCount > 0) {
    return NextResponse.json(
      { error: "Staff has attendance records, deactivate instead." },
      { status: 409 }
    );
  }

  // Delete staff profile and user in a transaction
  await prisma.$transaction([
    prisma.staffProfile.delete({ where: { userId: staffId } }),
    prisma.user.delete({ where: { id: staffId } }),
  ]);

  return NextResponse.json({ message: "Staff member deleted successfully" });
}
