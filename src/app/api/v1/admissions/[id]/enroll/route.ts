import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireSession, requireTenantAccess } from "@/lib/auth-helpers";
import { generateStudentUniqueId } from "@/lib/id-generator";
import { sendCredentialsSMS } from "@/lib/sms";
import bcrypt from "bcryptjs";

// Convert an admission inquiry at ADMISSION_CONFIRMED/ENROLLED stage into a real Student
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  try {
    const session = await requireSession();
    await requireTenantAccess(tenantId);

    // Only TENANT_ADMIN can enroll
    if (session.user.role !== "TENANT_ADMIN" && session.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const body = await req.json();
    const {
      admissionNumber,
      classId,
      sectionId,
      academicYearId,
    } = body;

    if (!admissionNumber || !classId || !sectionId || !academicYearId) {
      return NextResponse.json(
        { error: "Required: admissionNumber, classId, sectionId, academicYearId" },
        { status: 400 }
      );
    }

    // Fetch the inquiry
    const inquiry = await prisma.admissionInquiry.findFirst({
      where: { id: params.id, tenantId },
    });

    if (!inquiry) {
      return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    }

    if (inquiry.stage !== "ADMISSION_CONFIRMED" && inquiry.stage !== "OFFER_MADE") {
      return NextResponse.json(
        { error: `Cannot enroll from stage ${inquiry.stage}. Must be ADMISSION_CONFIRMED or OFFER_MADE.` },
        { status: 400 }
      );
    }

    if (inquiry.convertedStudentId) {
      return NextResponse.json(
        { error: "This inquiry has already been enrolled" },
        { status: 409 }
      );
    }

    // Validate admissionNumber uniqueness within tenant
    const existingAdmission = await prisma.student.findFirst({
      where: { tenantId, admissionNumber },
    });
    if (existingAdmission) {
      return NextResponse.json(
        { error: `Admission number ${admissionNumber} already exists in this school` },
        { status: 409 }
      );
    }

    // Fetch class + section for ID generation
    const section = await prisma.section.findFirst({
      where: { id: sectionId, classId },
      include: { class: true },
    });
    if (!section) {
      return NextResponse.json({ error: "Invalid class/section" }, { status: 400 });
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { schoolCode: true },
    });
    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    // Default password from DOB or fallback
    const dobPassword = inquiry.dateOfBirth
      ? formatDOBPassword(inquiry.dateOfBirth)
      : "Welcome@123";

    const passwordHash = await bcrypt.hash(dobPassword, 12);

    // Atomic transaction: create student + parent user + guardian profile + update inquiry
    const result = await prisma.$transaction(async (tx) => {
      // Generate unique student ID
      const classNumber = parseInt(section.class.name.replace(/\D/g, "")) || 1;
      const uniqueId = await generateStudentUniqueId({
          tenantId,
          academicYear: new Date().getFullYear(),
          board: section.class.boardType ?? "CBSE",
          classNumeric: classNumber,
          sectionName: section.name,
          schoolCode: tenant.schoolCode,
        });

      // Create student user (for login via uniqueId — students don't log in, but
      // the parent gets a User record linked to GuardianProfile)
      const studentRecord = await tx.student.create({
        data: {
          tenantId,
          uniqueId,
          admissionNumber,
          name: inquiry.studentName,
          dateOfBirth: inquiry.dateOfBirth ?? new Date(),
          classId,
          sectionId,
          gender: "OTHER",
          branchId: inquiry.branchId || session.user.branchId || "",
          admissionDate: new Date(),
          isActive: true,
        },
      });

      // Create parent User + GuardianProfile
      const parentUniqueId = `P${uniqueId}`; // prefix parent ID with P
      const parentUser = await tx.user.create({
        data: {
          uniqueId: parentUniqueId,
          name: inquiry.parentName,
          phone: inquiry.parentPhone,
          email: inquiry.parentEmail || undefined,
          passwordHash,
          role: "PARENT",
          tenantId,
          mustChangePassword: true,
          isActive: true,
        },
      });

      const guardianProfile = await tx.guardianProfile.create({
        data: {
          userId: parentUser.id,
        },
      });

      await tx.guardianStudent.create({
        data: {
          guardianId: guardianProfile.id,
          studentId: studentRecord.id,
          relationship: "FATHER", // default, admin can change later
          isPrimary: true,
          canApplyLeave: true,
          receivesNotifications: true,
        },
      });

      // Update inquiry as enrolled
      await tx.admissionInquiry.update({
        where: { id: params.id },
        data: {
          stage: "ENROLLED",
          convertedStudentId: studentRecord.id,
          convertedAt: new Date(),
        },
      });

      return {
        student: studentRecord,
        parentUniqueId,
        studentUniqueId: uniqueId,
      };
    });

    // Fire-and-forget: send credentials SMS to parent
    sendCredentialsSMS({
      phone: inquiry.parentPhone,
      name: inquiry.parentName,
      uniqueId: result.parentUniqueId,
      password: dobPassword,
      schoolName: "School",
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      student: {
        id: result.student.id,
        uniqueId: result.studentUniqueId,
        admissionNumber,
        name: inquiry.studentName,
      },
      parentCredentials: {
        uniqueId: result.parentUniqueId,
        // Don't return password in response — sent via SMS
      },
    });
  } catch (error) {
    console.error("Enroll error:", error);
    return NextResponse.json({ error: "Failed to enroll student" }, { status: 500 });
  }
}

function formatDOBPassword(dob: Date): string {
  const d = new Date(dob);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear());
  return `${dd}${mm}${yyyy}`;
}
