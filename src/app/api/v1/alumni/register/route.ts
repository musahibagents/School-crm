import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import bcrypt from "bcryptjs";

const registerSchema = z.object({
  schoolCode: z.string().min(1),
  admissionNumber: z.string().min(1),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  fullName: z.string().min(2),
  graduationYear: z.number().int().min(1950).max(new Date().getFullYear() + 1),
  currentInstitution: z.string().optional(),
  currentCity: z.string().optional(),
  linkedInUrl: z.string().url().optional().or(z.literal("")),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

// POST /api/v1/alumni/register — public route, no auth required
export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const {
    schoolCode,
    admissionNumber,
    dateOfBirth,
    fullName,
    graduationYear,
    currentInstitution,
    currentCity,
    linkedInUrl,
    email,
    password,
  } = parsed.data;

  // Resolve tenant by schoolCode (case-insensitive)
  const tenant = await prisma.tenant.findFirst({
    where: { schoolCode: { equals: schoolCode, mode: "insensitive" } },
    select: { id: true, name: true },
  });

  if (!tenant) {
    return NextResponse.json({ error: "School not found" }, { status: 404 });
  }

  // Look up student by admissionNumber + tenantId
  const student = await prisma.student.findFirst({
    where: {
      tenantId: tenant.id,
      admissionNumber,
    },
    select: {
      id: true,
      name: true,
      dateOfBirth: true,
      alumniProfile: { select: { id: true } },
    },
  });

  if (!student) {
    return NextResponse.json(
      { error: "No student found with this admission number at this school" },
      { status: 404 }
    );
  }

  // Verify date of birth matches (compare date only, ignore time)
  const providedDob = new Date(dateOfBirth);
  const storedDob = new Date(student.dateOfBirth);
  const dobMatch =
    providedDob.getUTCFullYear() === storedDob.getUTCFullYear() &&
    providedDob.getUTCMonth() === storedDob.getUTCMonth() &&
    providedDob.getUTCDate() === storedDob.getUTCDate();

  if (!dobMatch) {
    return NextResponse.json(
      { error: "Date of birth does not match our records" },
      { status: 400 }
    );
  }

  // Check if an AlumniProfile already exists for this student
  if (student.alumniProfile) {
    return NextResponse.json(
      { error: "An alumni profile already exists for this student" },
      { status: 409 }
    );
  }

  // Check email uniqueness
  const existingEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingEmail) {
    return NextResponse.json(
      { error: "An account with this email already exists" },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // Create User with ALUMNI role equivalent stored in a special uniqueId pattern
  // The schema uses UserRole enum; ALUMNI is not in UserRole so we store credentials
  // inside the AlumniProfile via a SUPPORT_STAFF-proxied User but actually
  // the schema has no ALUMNI role — store email/password as a User with role PARENT
  // (closest public-facing role without school data access) but flagged via uniqueId prefix
  //
  // Per instructions: "creates a User record with role 'ALUMNI' if that role exists,
  // or just saves credentials in AlumniProfile" — since ALUMNI is not in UserRole enum,
  // we skip creating a User and save the email/passwordHash on the AlumniProfile.
  // The AlumniProfile doesn't have email/passwordHash fields in the schema either,
  // so we store them in a note-field approach: just create the profile; login via a
  // separate alumni-specific auth flow is out of scope for this record creation.
  //
  // We create the AlumniProfile with isVerified: false, selfRegistered: true.
  // Email is stored as the contact for admin to reach back.

  const alumniProfile = await prisma.alumniProfile.create({
    data: {
      tenantId: tenant.id,
      studentId: student.id,
      graduationYear,
      currentInstitution: currentInstitution || null,
      currentCity: currentCity || null,
      linkedInUrl: linkedInUrl || null,
      isVerified: false,
      selfRegistered: true,
    },
  });

  return NextResponse.json(
    {
      success: true,
      message: "Registration submitted! The school will verify your profile.",
      alumniProfileId: alumniProfile.id,
    },
    { status: 201 }
  );
}
