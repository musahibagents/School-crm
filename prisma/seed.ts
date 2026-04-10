/**
 * Prisma Seed — creates Super Admin + 5 demo school tenants with realistic data.
 * Run: npm run db:seed
 *
 * Idempotent: uses upsert everywhere so it can be re-run safely.
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Pre-hash passwords once to avoid repeating bcrypt work */
async function hashPasswords() {
  const [superAdminPw, dpsPw, profPw, parentDobPw, schoolPw] =
    await Promise.all([
      bcrypt.hash("SuperAdmin@123", 12),
      bcrypt.hash("DPS@2024", 12),
      bcrypt.hash("Prof@2024", 12),
      bcrypt.hash("25092010", 12),
      bcrypt.hash("School@2024", 12),
    ]);
  return { superAdminPw, dpsPw, profPw, parentDobPw, schoolPw };
}

/** Create a class + sections A & B, return { classRecord, sectionA, sectionB } */
async function createClassWithSections(
  tenantId: string,
  branchId: string,
  academicYearId: string,
  grade: number,
  boardType: "CBSE" | "ICSE" | "STATE" | "IB" | "IGCSE" = "CBSE"
) {
  const classRecord = await prisma.class.upsert({
    where: {
      branchId_academicYearId_numericGrade: {
        branchId,
        academicYearId,
        numericGrade: grade,
      },
    },
    update: {},
    create: {
      tenantId,
      branchId,
      academicYearId,
      name: `Class ${grade}`,
      numericGrade: grade,
      boardType,
    },
  });

  const sectionA = await prisma.section.upsert({
    where: { classId_name: { classId: classRecord.id, name: "A" } },
    update: {},
    create: { classId: classRecord.id, name: "A" },
  });

  const sectionB = await prisma.section.upsert({
    where: { classId_name: { classId: classRecord.id, name: "B" } },
    update: {},
    create: { classId: classRecord.id, name: "B" },
  });

  return { classRecord, sectionA, sectionB };
}

// ─── Main seed ────────────────────────────────────────────────────────────────

async function main() {
  console.log("🌱 Seeding database...\n");

  const pw = await hashPasswords();

  // ═══════════════════════════════════════════════════════════════════════════
  // SUPER ADMIN
  // ═══════════════════════════════════════════════════════════════════════════
  const superAdmin = await prisma.user.upsert({
    where: { uniqueId: "SUPERADMIN001" },
    update: {},
    create: {
      uniqueId: "SUPERADMIN001",
      name: "Platform Admin",
      email: "admin@schoolcrm.in",
      passwordHash: pw.superAdminPw,
      role: "SUPER_ADMIN",
      mustChangePassword: false,
      isActive: true,
    },
  });
  console.log("✅ Super Admin:", superAdmin.uniqueId);

  // ═══════════════════════════════════════════════════════════════════════════
  // TENANT 1: Delhi Public School (Demo) — PREMIUM, ACTIVE
  // ═══════════════════════════════════════════════════════════════════════════
  const dps = await prisma.tenant.upsert({
    where: { slug: "demo-school" },
    update: {},
    create: {
      name: "Delhi Public School (Demo)",
      slug: "demo-school",
      schoolCode: "DPS",
      phone: "9876543210",
      email: "admin@dps.edu.in",
      city: "New Delhi",
      state: "Delhi",
      subscriptionTier: "PREMIUM",
      subscriptionStatus: "ACTIVE",
      subscriptionExpiresAt: new Date("2025-12-31"),
      maxStudents: 2000,
      onboardingCompleted: true,
    },
  });
  console.log("✅ Tenant 1:", dps.name);

  // --- Branches ---
  const dpsMain = await prisma.branch.upsert({
    where: { tenantId_code: { tenantId: dps.id, code: "MAIN" } },
    update: {},
    create: {
      tenantId: dps.id,
      name: "Main Campus",
      code: "MAIN",
      address: "15 School Road, Civil Lines",
      city: "New Delhi",
      phone: "9876543211",
      principalName: "Dr. Rajesh Sharma",
      isMainBranch: true,
    },
  });

  const dpsSouth = await prisma.branch.upsert({
    where: { tenantId_code: { tenantId: dps.id, code: "SOUTH" } },
    update: {},
    create: {
      tenantId: dps.id,
      name: "South Extension Campus",
      code: "SOUTH",
      address: "42 Ring Road, South Extension",
      city: "New Delhi",
      phone: "9876543220",
      principalName: "Mrs. Kavita Menon",
      isMainBranch: false,
    },
  });

  // --- Academic Year ---
  const dpsAY = await prisma.academicYear.upsert({
    where: { tenantId_name: { tenantId: dps.id, name: "2024-25" } },
    update: {},
    create: {
      tenantId: dps.id,
      name: "2024-25",
      startDate: new Date("2024-04-01"),
      endDate: new Date("2025-03-31"),
      isCurrent: true,
    },
  });

  // --- Classes: Main Campus 6-10, South Extension 6-8 ---
  const dpsMainClasses: Record<
    number,
    Awaited<ReturnType<typeof createClassWithSections>>
  > = {};
  for (const grade of [6, 7, 8, 9, 10]) {
    dpsMainClasses[grade] = await createClassWithSections(
      dps.id,
      dpsMain.id,
      dpsAY.id,
      grade,
      "CBSE"
    );
  }

  const dpsSouthClasses: Record<
    number,
    Awaited<ReturnType<typeof createClassWithSections>>
  > = {};
  for (const grade of [6, 7, 8]) {
    dpsSouthClasses[grade] = await createClassWithSections(
      dps.id,
      dpsSouth.id,
      dpsAY.id,
      grade,
      "CBSE"
    );
  }
  console.log("  📚 DPS classes created (Main: 6-10, South: 6-8)");

  // --- Tenant Admin (existing credentials) ---
  const dpsAdmin = await prisma.user.upsert({
    where: { uniqueId: "2024ADMDPS001" },
    update: {},
    create: {
      uniqueId: "2024ADMDPS001",
      tenantId: dps.id,
      branchId: dpsMain.id,
      name: "Rajesh Sharma",
      email: "principal@dps.edu.in",
      phone: "9876543212",
      passwordHash: pw.dpsPw,
      role: "TENANT_ADMIN",
      mustChangePassword: false,
    },
  });

  // --- Professors (5 total) ---
  // Professor 1 — existing Anita Kumari Singh
  const prof1 = await prisma.user.upsert({
    where: { uniqueId: "2024AKSDPS001" },
    update: {},
    create: {
      uniqueId: "2024AKSDPS001",
      tenantId: dps.id,
      branchId: dpsMain.id,
      name: "Anita Kumari Singh",
      email: "anita@dps.edu.in",
      phone: "9876543213",
      passwordHash: pw.profPw,
      role: "PROFESSOR",
      mustChangePassword: false,
      dateOfBirth: new Date("1985-03-15"),
    },
  });
  await prisma.staffProfile.upsert({
    where: { userId: prof1.id },
    update: {},
    create: {
      userId: prof1.id,
      employeeCode: "2024AKSDPS001",
      designation: "Senior Teacher",
      department: "Mathematics",
      qualification: "M.Sc Mathematics, B.Ed",
      specializations: ["Mathematics", "Science"],
      joiningDate: new Date("2020-06-01"),
      employmentType: "FULL_TIME",
      baseSalary: 45000,
      salaryComponents: { hra: 9000, da: 4500, ta: 1500 },
      mentorClassId: dpsMainClasses[7].classRecord.id,
    },
  });

  // Professor 2 — Vikram Mehta (existing pattern)
  const prof2 = await prisma.user.upsert({
    where: { uniqueId: "2024VMDDPS002" },
    update: {},
    create: {
      uniqueId: "2024VMDDPS002",
      tenantId: dps.id,
      branchId: dpsMain.id,
      name: "Vikram Mehta",
      email: "vikram@dps.edu.in",
      phone: "9876543230",
      passwordHash: pw.profPw,
      role: "PROFESSOR",
      mustChangePassword: false,
      dateOfBirth: new Date("1980-08-22"),
    },
  });
  await prisma.staffProfile.upsert({
    where: { userId: prof2.id },
    update: {},
    create: {
      userId: prof2.id,
      employeeCode: "2024VMDDPS002",
      designation: "Head of Science",
      department: "Science",
      qualification: "M.Sc Physics, B.Ed",
      specializations: ["Physics", "Environmental Science"],
      joiningDate: new Date("2018-04-01"),
      employmentType: "FULL_TIME",
      baseSalary: 52000,
      salaryComponents: { hra: 10400, da: 5200, ta: 1600 },
      mentorClassId: dpsMainClasses[9].classRecord.id,
    },
  });

  // Professor 3 — Sunita Devi
  const prof3 = await prisma.user.upsert({
    where: { uniqueId: "2024SDDDDPS003" },
    update: {},
    create: {
      uniqueId: "2024SDDDDPS003",
      tenantId: dps.id,
      branchId: dpsMain.id,
      name: "Sunita Devi",
      email: "sunita@dps.edu.in",
      phone: "9876543231",
      passwordHash: pw.profPw,
      role: "PROFESSOR",
      mustChangePassword: false,
      dateOfBirth: new Date("1990-01-10"),
    },
  });
  await prisma.staffProfile.upsert({
    where: { userId: prof3.id },
    update: {},
    create: {
      userId: prof3.id,
      employeeCode: "2024SDDDDPS003",
      designation: "English Teacher",
      department: "English",
      qualification: "M.A English, B.Ed",
      specializations: ["English Literature", "Grammar"],
      joiningDate: new Date("2022-07-15"),
      employmentType: "FULL_TIME",
      baseSalary: 38000,
      salaryComponents: { hra: 7600, da: 3800, ta: 1500 },
      mentorClassId: dpsMainClasses[6].classRecord.id,
    },
  });

  // Professor 4 — Ramesh Kumar (South Extension)
  const prof4 = await prisma.user.upsert({
    where: { uniqueId: "2024RKDDDPS004" },
    update: {},
    create: {
      uniqueId: "2024RKDDDPS004",
      tenantId: dps.id,
      branchId: dpsSouth.id,
      name: "Ramesh Kumar",
      email: "ramesh@dps.edu.in",
      phone: "9876543232",
      passwordHash: pw.profPw,
      role: "PROFESSOR",
      mustChangePassword: false,
      dateOfBirth: new Date("1982-11-05"),
    },
  });
  await prisma.staffProfile.upsert({
    where: { userId: prof4.id },
    update: {},
    create: {
      userId: prof4.id,
      employeeCode: "2024RKDDDPS004",
      designation: "Senior Teacher",
      department: "Hindi",
      qualification: "M.A Hindi, B.Ed",
      specializations: ["Hindi", "Sanskrit"],
      joiningDate: new Date("2019-04-01"),
      employmentType: "FULL_TIME",
      baseSalary: 42000,
      salaryComponents: { hra: 8400, da: 4200, ta: 1500 },
      mentorClassId: dpsSouthClasses[7].classRecord.id,
    },
  });

  // Professor 5 — Meera Patel (South Extension)
  const prof5 = await prisma.user.upsert({
    where: { uniqueId: "2024MPDDPS005" },
    update: {},
    create: {
      uniqueId: "2024MPDDPS005",
      tenantId: dps.id,
      branchId: dpsSouth.id,
      name: "Meera Patel",
      email: "meera@dps.edu.in",
      phone: "9876543233",
      passwordHash: pw.profPw,
      role: "PROFESSOR",
      mustChangePassword: false,
      dateOfBirth: new Date("1988-06-18"),
    },
  });
  await prisma.staffProfile.upsert({
    where: { userId: prof5.id },
    update: {},
    create: {
      userId: prof5.id,
      employeeCode: "2024MPDDPS005",
      designation: "Science Teacher",
      department: "Science",
      qualification: "M.Sc Chemistry, B.Ed",
      specializations: ["Chemistry", "Biology"],
      joiningDate: new Date("2021-06-01"),
      employmentType: "FULL_TIME",
      baseSalary: 40000,
      salaryComponents: { hra: 8000, da: 4000, ta: 1500 },
      mentorClassId: dpsSouthClasses[8].classRecord.id,
    },
  });
  console.log("  👩‍🏫 DPS 5 professors created");

  // --- Parents (3) ---
  // Parent 1 — existing Priya Nair
  const parent1 = await prisma.user.upsert({
    where: { uniqueId: "2024PRNDPS001" },
    update: {},
    create: {
      uniqueId: "2024PRNDPS001",
      tenantId: dps.id,
      name: "Priya Nair",
      phone: "9876543214",
      passwordHash: pw.parentDobPw,
      role: "PARENT",
      mustChangePassword: true,
    },
  });
  const guardian1 = await prisma.guardianProfile.upsert({
    where: { userId: parent1.id },
    update: {},
    create: {
      userId: parent1.id,
      occupation: "Teacher",
      annualIncome: 600000,
    },
  });

  // Parent 2 — Suresh Gupta
  const parent2 = await prisma.user.upsert({
    where: { uniqueId: "2024SGDDPS002" },
    update: {},
    create: {
      uniqueId: "2024SGDDPS002",
      tenantId: dps.id,
      name: "Suresh Gupta",
      phone: "9876543240",
      passwordHash: pw.parentDobPw,
      role: "PARENT",
      mustChangePassword: true,
    },
  });
  const guardian2 = await prisma.guardianProfile.upsert({
    where: { userId: parent2.id },
    update: {},
    create: {
      userId: parent2.id,
      occupation: "Business Owner",
      annualIncome: 1200000,
    },
  });

  // Parent 3 — Fatima Begum
  const parent3 = await prisma.user.upsert({
    where: { uniqueId: "2024FBDDPS003" },
    update: {},
    create: {
      uniqueId: "2024FBDDPS003",
      tenantId: dps.id,
      name: "Fatima Begum",
      phone: "9876543241",
      passwordHash: pw.parentDobPw,
      role: "PARENT",
      mustChangePassword: true,
    },
  });
  const guardian3 = await prisma.guardianProfile.upsert({
    where: { userId: parent3.id },
    update: {},
    create: {
      userId: parent3.id,
      occupation: "Doctor",
      annualIncome: 1500000,
    },
  });
  console.log("  👨‍👩‍👧 DPS 3 parents created");

  // --- Students (15 total) ---
  // Main Campus students (10)
  const dpsStudents = [
    // Class 7A — existing Arjun Nair + 1 more
    {
      uniqueId: "2024CBSE07ADPS001",
      admNo: "DPS/2024/001",
      roll: "1",
      name: "Arjun Nair",
      dob: "2010-09-25",
      gender: "MALE" as const,
      blood: "B_POS" as const,
      classGrade: 7,
      section: "A",
      branch: "main",
      guardianIdx: 0,
      relationship: "MOTHER" as const,
    },
    {
      uniqueId: "2024CBSE07ADPS002",
      admNo: "DPS/2024/002",
      roll: "2",
      name: "Aarav Gupta",
      dob: "2010-05-14",
      gender: "MALE" as const,
      blood: "A_POS" as const,
      classGrade: 7,
      section: "A",
      branch: "main",
      guardianIdx: 1,
      relationship: "FATHER" as const,
    },
    {
      uniqueId: "2024CBSE07BDPS003",
      admNo: "DPS/2024/003",
      roll: "1",
      name: "Diya Sharma",
      dob: "2010-12-03",
      gender: "FEMALE" as const,
      blood: "O_POS" as const,
      classGrade: 7,
      section: "B",
      branch: "main",
      guardianIdx: 2,
      relationship: "MOTHER" as const,
    },
    // Class 8A
    {
      uniqueId: "2024CBSE08ADPS004",
      admNo: "DPS/2024/004",
      roll: "1",
      name: "Rohan Verma",
      dob: "2009-07-19",
      gender: "MALE" as const,
      blood: "AB_POS" as const,
      classGrade: 8,
      section: "A",
      branch: "main",
      guardianIdx: 1,
      relationship: "FATHER" as const,
    },
    {
      uniqueId: "2024CBSE08ADPS005",
      admNo: "DPS/2024/005",
      roll: "2",
      name: "Ananya Iyer",
      dob: "2009-03-08",
      gender: "FEMALE" as const,
      blood: "B_NEG" as const,
      classGrade: 8,
      section: "A",
      branch: "main",
      guardianIdx: 0,
      relationship: "MOTHER" as const,
    },
    // Class 9B
    {
      uniqueId: "2024CBSE09BDPS006",
      admNo: "DPS/2024/006",
      roll: "1",
      name: "Kabir Singh",
      dob: "2009-01-22",
      gender: "MALE" as const,
      blood: "O_NEG" as const,
      classGrade: 9,
      section: "B",
      branch: "main",
      guardianIdx: 2,
      relationship: "MOTHER" as const,
    },
    // Class 6A
    {
      uniqueId: "2024CBSE06ADPS007",
      admNo: "DPS/2024/007",
      roll: "1",
      name: "Ishita Reddy",
      dob: "2011-11-30",
      gender: "FEMALE" as const,
      blood: "A_NEG" as const,
      classGrade: 6,
      section: "A",
      branch: "main",
      guardianIdx: 0,
      relationship: "MOTHER" as const,
    },
    {
      uniqueId: "2024CBSE06BDPS008",
      admNo: "DPS/2024/008",
      roll: "1",
      name: "Vivaan Joshi",
      dob: "2012-04-17",
      gender: "MALE" as const,
      blood: "B_POS" as const,
      classGrade: 6,
      section: "B",
      branch: "main",
      guardianIdx: 1,
      relationship: "FATHER" as const,
    },
    // Class 10A
    {
      uniqueId: "2024CBSE10ADPS009",
      admNo: "DPS/2024/009",
      roll: "1",
      name: "Sanya Malhotra",
      dob: "2008-06-12",
      gender: "FEMALE" as const,
      blood: "AB_NEG" as const,
      classGrade: 10,
      section: "A",
      branch: "main",
      guardianIdx: 2,
      relationship: "MOTHER" as const,
    },
    {
      uniqueId: "2024CBSE10BDPS010",
      admNo: "DPS/2024/010",
      roll: "1",
      name: "Aditya Saxena",
      dob: "2008-09-05",
      gender: "MALE" as const,
      blood: "O_POS" as const,
      classGrade: 10,
      section: "B",
      branch: "main",
      guardianIdx: 1,
      relationship: "FATHER" as const,
    },
    // South Extension students (5)
    {
      uniqueId: "2024CBSE06ADPS011",
      admNo: "DPS/2024/011",
      roll: "1",
      name: "Meghna Das",
      dob: "2011-08-20",
      gender: "FEMALE" as const,
      blood: "A_POS" as const,
      classGrade: 6,
      section: "A",
      branch: "south",
      guardianIdx: 0,
      relationship: "MOTHER" as const,
    },
    {
      uniqueId: "2024CBSE06BDPS012",
      admNo: "DPS/2024/012",
      roll: "1",
      name: "Harsh Pandey",
      dob: "2011-02-14",
      gender: "MALE" as const,
      blood: "B_POS" as const,
      classGrade: 6,
      section: "B",
      branch: "south",
      guardianIdx: 1,
      relationship: "FATHER" as const,
    },
    {
      uniqueId: "2024CBSE07ADPS013",
      admNo: "DPS/2024/013",
      roll: "1",
      name: "Tanya Kapoor",
      dob: "2010-10-09",
      gender: "FEMALE" as const,
      blood: "O_POS" as const,
      classGrade: 7,
      section: "A",
      branch: "south",
      guardianIdx: 2,
      relationship: "MOTHER" as const,
    },
    {
      uniqueId: "2024CBSE08ADPS014",
      admNo: "DPS/2024/014",
      roll: "1",
      name: "Rahul Bhatia",
      dob: "2009-12-25",
      gender: "MALE" as const,
      blood: "AB_POS" as const,
      classGrade: 8,
      section: "A",
      branch: "south",
      guardianIdx: 0,
      relationship: "MOTHER" as const,
    },
    {
      uniqueId: "2024CBSE08BDPS015",
      admNo: "DPS/2024/015",
      roll: "1",
      name: "Nisha Agarwal",
      dob: "2009-04-30",
      gender: "FEMALE" as const,
      blood: "B_NEG" as const,
      classGrade: 8,
      section: "B",
      branch: "south",
      guardianIdx: 1,
      relationship: "FATHER" as const,
    },
  ];

  const guardians = [guardian1, guardian2, guardian3];
  const createdDpsStudents: Array<{ id: string; uniqueId: string }> = [];

  for (const s of dpsStudents) {
    const classes =
      s.branch === "main" ? dpsMainClasses : dpsSouthClasses;
    const branchId = s.branch === "main" ? dpsMain.id : dpsSouth.id;
    const cls = classes[s.classGrade];
    const sec = s.section === "A" ? cls.sectionA : cls.sectionB;

    const student = await prisma.student.upsert({
      where: { uniqueId: s.uniqueId },
      update: {},
      create: {
        tenantId: dps.id,
        branchId,
        classId: cls.classRecord.id,
        sectionId: sec.id,
        uniqueId: s.uniqueId,
        admissionNumber: s.admNo,
        rollNumber: s.roll,
        name: s.name,
        dateOfBirth: new Date(s.dob),
        gender: s.gender,
        bloodGroup: s.blood,
        boardType: "CBSE",
        admissionDate: new Date("2024-04-01"),
        previousSchool: "Previous School",
        previousPercentage: 75 + Math.floor(Math.random() * 20),
      },
    });
    createdDpsStudents.push(student);

    // Link guardian
    const gp = guardians[s.guardianIdx];
    await prisma.guardianStudent.upsert({
      where: {
        guardianId_studentId: {
          guardianId: gp.id,
          studentId: student.id,
        },
      },
      update: {},
      create: {
        guardianId: gp.id,
        studentId: student.id,
        relationship: s.relationship,
        isPrimary: true,
        canApplyLeave: true,
        receivesNotifications: true,
        receivesReports: true,
      },
    });
  }
  console.log("  🎓 DPS 15 students created & linked to parents");

  // --- Fee Structures (2) ---
  const dpsTuitionFee = await prisma.feeStructure.upsert({
    where: { id: "dps-tuition-monthly" },
    update: {},
    create: {
      id: "dps-tuition-monthly",
      tenantId: dps.id,
      academicYearId: dpsAY.id,
      name: "Tuition Fee (Monthly)",
      feeType: "TUITION",
      amount: 5000,
      frequency: "MONTHLY",
      lateFinePerDay: 50,
      dueDate: new Date("2024-04-10"),
      isActive: true,
    },
  });

  const dpsSportsFee = await prisma.feeStructure.upsert({
    where: { id: "dps-sports-annual" },
    update: {},
    create: {
      id: "dps-sports-annual",
      tenantId: dps.id,
      academicYearId: dpsAY.id,
      name: "Annual Sports Fee",
      feeType: "ACTIVITY",
      amount: 3000,
      frequency: "ANNUAL",
      lateFinePerDay: 25,
      dueDate: new Date("2024-06-30"),
      isActive: true,
    },
  });
  console.log("  💰 DPS 2 fee structures created");

  // --- Fee Payments (5) ---
  const dpsFeePayments = [
    {
      id: "dps-fp-001",
      studentIdx: 0,
      feeStructureId: dpsTuitionFee.id,
      amount: 5000,
      totalAmount: 5000,
      paidAmount: 5000,
      dueDate: "2024-04-10",
      paymentDate: "2024-04-08",
      status: "PAID" as const,
      method: "UPI" as const,
      receipt: "RCP-DPS-2024-001",
      txn: "UPI-DPS-20240408-001",
    },
    {
      id: "dps-fp-002",
      studentIdx: 1,
      feeStructureId: dpsTuitionFee.id,
      amount: 5000,
      totalAmount: 5000,
      paidAmount: 5000,
      dueDate: "2024-04-10",
      paymentDate: "2024-04-10",
      status: "PAID" as const,
      method: "NET_BANKING" as const,
      receipt: "RCP-DPS-2024-002",
      txn: "NB-DPS-20240410-001",
    },
    {
      id: "dps-fp-003",
      studentIdx: 2,
      feeStructureId: dpsTuitionFee.id,
      amount: 5000,
      totalAmount: 5000,
      paidAmount: 0,
      dueDate: "2024-05-10",
      paymentDate: null,
      status: "PENDING" as const,
      method: null,
      receipt: "RCP-DPS-2024-003",
      txn: null,
    },
    {
      id: "dps-fp-004",
      studentIdx: 3,
      feeStructureId: dpsTuitionFee.id,
      amount: 5000,
      totalAmount: 5250,
      paidAmount: 0,
      dueDate: "2024-04-10",
      paymentDate: null,
      status: "OVERDUE" as const,
      method: null,
      receipt: "RCP-DPS-2024-004",
      txn: null,
    },
    {
      id: "dps-fp-005",
      studentIdx: 0,
      feeStructureId: dpsSportsFee.id,
      amount: 3000,
      totalAmount: 3000,
      paidAmount: 1500,
      dueDate: "2024-06-30",
      paymentDate: "2024-06-15",
      status: "PARTIAL" as const,
      method: "CASH" as const,
      receipt: "RCP-DPS-2024-005",
      txn: null,
    },
  ];

  for (const fp of dpsFeePayments) {
    await prisma.feePayment.upsert({
      where: { id: fp.id },
      update: {},
      create: {
        id: fp.id,
        tenantId: dps.id,
        studentId: createdDpsStudents[fp.studentIdx].id,
        feeStructureId: fp.feeStructureId,
        amount: fp.amount,
        lateFine: fp.status === "OVERDUE" ? 250 : 0,
        discount: 0,
        totalAmount: fp.totalAmount,
        paidAmount: fp.paidAmount,
        dueDate: new Date(fp.dueDate),
        paymentDate: fp.paymentDate ? new Date(fp.paymentDate) : null,
        paymentMethod: fp.method,
        transactionId: fp.txn,
        receiptNumber: fp.receipt,
        status: fp.status,
      },
    });
  }
  console.log("  🧾 DPS 5 fee payments created");

  // --- Subscription Logs (3) ---
  const dpsSubLogs = [
    {
      id: "dps-sub-001",
      action: "TRIAL_STARTED",
      tier: "BASIC" as const,
      amount: 0,
      notes: "Free 30-day trial started",
      createdAt: new Date("2024-01-15"),
    },
    {
      id: "dps-sub-002",
      action: "UPGRADED",
      tier: "STANDARD" as const,
      amount: 15000,
      notes: "Upgraded from BASIC trial to STANDARD annual plan",
      createdAt: new Date("2024-02-15"),
    },
    {
      id: "dps-sub-003",
      action: "UPGRADED",
      tier: "PREMIUM" as const,
      amount: 30000,
      notes: "Upgraded to PREMIUM — added second branch",
      createdAt: new Date("2024-06-01"),
    },
  ];

  for (const sl of dpsSubLogs) {
    await prisma.subscriptionLog.upsert({
      where: { id: sl.id },
      update: {},
      create: {
        id: sl.id,
        tenantId: dps.id,
        action: sl.action,
        tier: sl.tier,
        amount: sl.amount,
        notes: sl.notes,
        createdAt: sl.createdAt,
      },
    });
  }
  console.log("  📋 DPS 3 subscription logs created");

  // --- ID Sequences ---
  const dpsSeqKeys = [
    { key: "STUDENT_2024_6_A", val: 2 },
    { key: "STUDENT_2024_6_B", val: 2 },
    { key: "STUDENT_2024_7_A", val: 3 },
    { key: "STUDENT_2024_7_B", val: 1 },
    { key: "STUDENT_2024_8_A", val: 3 },
    { key: "STUDENT_2024_8_B", val: 1 },
    { key: "STUDENT_2024_9_B", val: 1 },
    { key: "STUDENT_2024_10_A", val: 1 },
    { key: "STUDENT_2024_10_B", val: 1 },
    { key: "STAFF_2024", val: 5 },
  ];
  for (const seq of dpsSeqKeys) {
    await prisma.idSequence.upsert({
      where: {
        tenantId_sequenceKey: {
          tenantId: dps.id,
          sequenceKey: seq.key,
        },
      },
      update: {},
      create: {
        tenantId: dps.id,
        sequenceKey: seq.key,
        lastValue: seq.val,
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TENANT 2: St. Mary's Convent School — STANDARD, ACTIVE
  // ═══════════════════════════════════════════════════════════════════════════
  const smc = await prisma.tenant.upsert({
    where: { slug: "st-marys" },
    update: {},
    create: {
      name: "St. Mary's Convent School",
      slug: "st-marys",
      schoolCode: "SMC",
      phone: "9811223344",
      email: "admin@stmarys.edu.in",
      city: "Lucknow",
      state: "Uttar Pradesh",
      subscriptionTier: "STANDARD",
      subscriptionStatus: "ACTIVE",
      subscriptionExpiresAt: new Date("2025-09-30"),
      maxStudents: 1000,
      onboardingCompleted: true,
    },
  });
  console.log("\n✅ Tenant 2:", smc.name);

  const smcBranch = await prisma.branch.upsert({
    where: { tenantId_code: { tenantId: smc.id, code: "MAIN" } },
    update: {},
    create: {
      tenantId: smc.id,
      name: "Main Campus",
      code: "MAIN",
      address: "23 Hazratganj, Lucknow",
      city: "Lucknow",
      phone: "9811223345",
      principalName: "Sister Mary Thomas",
      isMainBranch: true,
    },
  });

  const smcAY = await prisma.academicYear.upsert({
    where: { tenantId_name: { tenantId: smc.id, name: "2024-25" } },
    update: {},
    create: {
      tenantId: smc.id,
      name: "2024-25",
      startDate: new Date("2024-04-01"),
      endDate: new Date("2025-03-31"),
      isCurrent: true,
    },
  });

  const smcClasses: Record<
    number,
    Awaited<ReturnType<typeof createClassWithSections>>
  > = {};
  for (const grade of [6, 7, 8]) {
    smcClasses[grade] = await createClassWithSections(
      smc.id,
      smcBranch.id,
      smcAY.id,
      grade,
      "ICSE"
    );
  }

  // Tenant Admin
  await prisma.user.upsert({
    where: { uniqueId: "2024ADMSMC001" },
    update: {},
    create: {
      uniqueId: "2024ADMSMC001",
      tenantId: smc.id,
      branchId: smcBranch.id,
      name: "Sister Mary Thomas",
      email: "principal@stmarys.edu.in",
      phone: "9811223346",
      passwordHash: pw.schoolPw,
      role: "TENANT_ADMIN",
      mustChangePassword: false,
    },
  });

  // 2 Professors
  const smcProf1 = await prisma.user.upsert({
    where: { uniqueId: "2024JMDSMC001" },
    update: {},
    create: {
      uniqueId: "2024JMDSMC001",
      tenantId: smc.id,
      branchId: smcBranch.id,
      name: "Joseph Mathew",
      email: "joseph@stmarys.edu.in",
      phone: "9811223350",
      passwordHash: pw.schoolPw,
      role: "PROFESSOR",
      mustChangePassword: false,
      dateOfBirth: new Date("1983-07-22"),
    },
  });
  await prisma.staffProfile.upsert({
    where: { userId: smcProf1.id },
    update: {},
    create: {
      userId: smcProf1.id,
      employeeCode: "2024JMDSMC001",
      designation: "Senior Teacher",
      department: "Mathematics",
      qualification: "M.Sc Mathematics, B.Ed",
      specializations: ["Mathematics"],
      joiningDate: new Date("2019-06-01"),
      employmentType: "FULL_TIME",
      baseSalary: 40000,
      salaryComponents: { hra: 8000, da: 4000, ta: 1500 },
      mentorClassId: smcClasses[7].classRecord.id,
    },
  });

  const smcProf2 = await prisma.user.upsert({
    where: { uniqueId: "2024GKDSMC002" },
    update: {},
    create: {
      uniqueId: "2024GKDSMC002",
      tenantId: smc.id,
      branchId: smcBranch.id,
      name: "Geeta Krishnan",
      email: "geeta@stmarys.edu.in",
      phone: "9811223351",
      passwordHash: pw.schoolPw,
      role: "PROFESSOR",
      mustChangePassword: false,
      dateOfBirth: new Date("1987-04-11"),
    },
  });
  await prisma.staffProfile.upsert({
    where: { userId: smcProf2.id },
    update: {},
    create: {
      userId: smcProf2.id,
      employeeCode: "2024GKDSMC002",
      designation: "English Teacher",
      department: "English",
      qualification: "M.A English, B.Ed",
      specializations: ["English", "Social Science"],
      joiningDate: new Date("2021-04-01"),
      employmentType: "FULL_TIME",
      baseSalary: 35000,
      salaryComponents: { hra: 7000, da: 3500, ta: 1500 },
      mentorClassId: smcClasses[6].classRecord.id,
    },
  });

  // 8 Students
  const smcStudentData = [
    { uid: "2024ICSE06ASMC001", admNo: "SMC/2024/001", roll: "1", name: "Maria John", dob: "2011-03-15", gender: "FEMALE" as const, grade: 6, sec: "A" },
    { uid: "2024ICSE06ASMC002", admNo: "SMC/2024/002", roll: "2", name: "Teresa Paul", dob: "2011-07-20", gender: "FEMALE" as const, grade: 6, sec: "A" },
    { uid: "2024ICSE06BSMC003", admNo: "SMC/2024/003", roll: "1", name: "Samuel David", dob: "2011-11-05", gender: "MALE" as const, grade: 6, sec: "B" },
    { uid: "2024ICSE07ASMC004", admNo: "SMC/2024/004", roll: "1", name: "Priyanka Mishra", dob: "2010-01-28", gender: "FEMALE" as const, grade: 7, sec: "A" },
    { uid: "2024ICSE07ASMC005", admNo: "SMC/2024/005", roll: "2", name: "Ravi Tiwari", dob: "2010-06-14", gender: "MALE" as const, grade: 7, sec: "A" },
    { uid: "2024ICSE07BSMC006", admNo: "SMC/2024/006", roll: "1", name: "Sneha Chauhan", dob: "2010-09-03", gender: "FEMALE" as const, grade: 7, sec: "B" },
    { uid: "2024ICSE08ASMC007", admNo: "SMC/2024/007", roll: "1", name: "Arun Kumar", dob: "2009-05-18", gender: "MALE" as const, grade: 8, sec: "A" },
    { uid: "2024ICSE08BSMC008", admNo: "SMC/2024/008", roll: "1", name: "Kavitha Nair", dob: "2009-08-25", gender: "FEMALE" as const, grade: 8, sec: "B" },
  ];

  for (const s of smcStudentData) {
    const cls = smcClasses[s.grade];
    const sec = s.sec === "A" ? cls.sectionA : cls.sectionB;
    await prisma.student.upsert({
      where: { uniqueId: s.uid },
      update: {},
      create: {
        tenantId: smc.id,
        branchId: smcBranch.id,
        classId: cls.classRecord.id,
        sectionId: sec.id,
        uniqueId: s.uid,
        admissionNumber: s.admNo,
        rollNumber: s.roll,
        name: s.name,
        dateOfBirth: new Date(s.dob),
        gender: s.gender,
        boardType: "ICSE",
        admissionDate: new Date("2024-04-01"),
      },
    });
  }
  console.log("  🎓 SMC 8 students created");

  // Subscription log
  await prisma.subscriptionLog.upsert({
    where: { id: "smc-sub-001" },
    update: {},
    create: {
      id: "smc-sub-001",
      tenantId: smc.id,
      action: "SUBSCRIBED",
      tier: "STANDARD",
      amount: 15000,
      notes: "Annual STANDARD plan purchased",
      createdAt: new Date("2024-03-01"),
    },
  });

  // ID Sequences
  for (const seq of [
    { key: "STUDENT_2024_6_A", val: 2 },
    { key: "STUDENT_2024_6_B", val: 1 },
    { key: "STUDENT_2024_7_A", val: 2 },
    { key: "STUDENT_2024_7_B", val: 1 },
    { key: "STUDENT_2024_8_A", val: 1 },
    { key: "STUDENT_2024_8_B", val: 1 },
    { key: "STAFF_2024", val: 2 },
  ]) {
    await prisma.idSequence.upsert({
      where: {
        tenantId_sequenceKey: { tenantId: smc.id, sequenceKey: seq.key },
      },
      update: {},
      create: {
        tenantId: smc.id,
        sequenceKey: seq.key,
        lastValue: seq.val,
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TENANT 3: Greenfield Academy — BASIC, TRIAL
  // ═══════════════════════════════════════════════════════════════════════════
  const gfa = await prisma.tenant.upsert({
    where: { slug: "greenfield" },
    update: {},
    create: {
      name: "Greenfield Academy",
      slug: "greenfield",
      schoolCode: "GFA",
      phone: "9922334455",
      email: "admin@greenfield.edu.in",
      city: "Pune",
      state: "Maharashtra",
      subscriptionTier: "BASIC",
      subscriptionStatus: "TRIAL",
      subscriptionExpiresAt: new Date("2025-05-15"),
      maxStudents: 500,
      onboardingCompleted: false,
    },
  });
  console.log("\n✅ Tenant 3:", gfa.name);

  const gfaBranch = await prisma.branch.upsert({
    where: { tenantId_code: { tenantId: gfa.id, code: "MAIN" } },
    update: {},
    create: {
      tenantId: gfa.id,
      name: "Main Campus",
      code: "MAIN",
      address: "Baner Road, Pune",
      city: "Pune",
      phone: "9922334456",
      principalName: "Mr. Ajay Deshmukh",
      isMainBranch: true,
    },
  });

  const gfaAY = await prisma.academicYear.upsert({
    where: { tenantId_name: { tenantId: gfa.id, name: "2024-25" } },
    update: {},
    create: {
      tenantId: gfa.id,
      name: "2024-25",
      startDate: new Date("2024-04-01"),
      endDate: new Date("2025-03-31"),
      isCurrent: true,
    },
  });

  const gfaClasses: Record<
    number,
    Awaited<ReturnType<typeof createClassWithSections>>
  > = {};
  for (const grade of [6, 7]) {
    gfaClasses[grade] = await createClassWithSections(
      gfa.id,
      gfaBranch.id,
      gfaAY.id,
      grade,
      "STATE"
    );
  }

  // Tenant Admin
  await prisma.user.upsert({
    where: { uniqueId: "2024ADMGFA001" },
    update: {},
    create: {
      uniqueId: "2024ADMGFA001",
      tenantId: gfa.id,
      branchId: gfaBranch.id,
      name: "Ajay Deshmukh",
      email: "principal@greenfield.edu.in",
      phone: "9922334457",
      passwordHash: pw.schoolPw,
      role: "TENANT_ADMIN",
      mustChangePassword: false,
    },
  });

  // 1 Professor
  const gfaProf1 = await prisma.user.upsert({
    where: { uniqueId: "2024NPDGFA001" },
    update: {},
    create: {
      uniqueId: "2024NPDGFA001",
      tenantId: gfa.id,
      branchId: gfaBranch.id,
      name: "Neha Patil",
      email: "neha@greenfield.edu.in",
      phone: "9922334460",
      passwordHash: pw.schoolPw,
      role: "PROFESSOR",
      mustChangePassword: false,
      dateOfBirth: new Date("1991-02-28"),
    },
  });
  await prisma.staffProfile.upsert({
    where: { userId: gfaProf1.id },
    update: {},
    create: {
      userId: gfaProf1.id,
      employeeCode: "2024NPDGFA001",
      designation: "Class Teacher",
      department: "General",
      qualification: "B.Ed",
      specializations: ["Mathematics", "Science"],
      joiningDate: new Date("2024-04-01"),
      employmentType: "FULL_TIME",
      baseSalary: 28000,
      salaryComponents: { hra: 5600, da: 2800, ta: 1500 },
      mentorClassId: gfaClasses[6].classRecord.id,
    },
  });

  // 3 Students
  const gfaStudentData = [
    { uid: "2024STATE06AGFA001", admNo: "GFA/2024/001", roll: "1", name: "Omkar Jadhav", dob: "2011-05-10", gender: "MALE" as const, grade: 6, sec: "A" },
    { uid: "2024STATE06BGFA002", admNo: "GFA/2024/002", roll: "1", name: "Sakshi More", dob: "2011-09-22", gender: "FEMALE" as const, grade: 6, sec: "B" },
    { uid: "2024STATE07AGFA003", admNo: "GFA/2024/003", roll: "1", name: "Pranav Kulkarni", dob: "2010-12-08", gender: "MALE" as const, grade: 7, sec: "A" },
  ];

  for (const s of gfaStudentData) {
    const cls = gfaClasses[s.grade];
    const sec = s.sec === "A" ? cls.sectionA : cls.sectionB;
    await prisma.student.upsert({
      where: { uniqueId: s.uid },
      update: {},
      create: {
        tenantId: gfa.id,
        branchId: gfaBranch.id,
        classId: cls.classRecord.id,
        sectionId: sec.id,
        uniqueId: s.uid,
        admissionNumber: s.admNo,
        rollNumber: s.roll,
        name: s.name,
        dateOfBirth: new Date(s.dob),
        gender: s.gender,
        boardType: "STATE",
        admissionDate: new Date("2024-04-01"),
      },
    });
  }
  console.log("  🎓 GFA 3 students created");

  // Subscription log — trial only
  await prisma.subscriptionLog.upsert({
    where: { id: "gfa-sub-001" },
    update: {},
    create: {
      id: "gfa-sub-001",
      tenantId: gfa.id,
      action: "TRIAL_STARTED",
      tier: "BASIC",
      amount: 0,
      notes: "Free 30-day trial started",
      createdAt: new Date("2025-04-15"),
    },
  });

  // ID Sequences
  for (const seq of [
    { key: "STUDENT_2024_6_A", val: 1 },
    { key: "STUDENT_2024_6_B", val: 1 },
    { key: "STUDENT_2024_7_A", val: 1 },
    { key: "STAFF_2024", val: 1 },
  ]) {
    await prisma.idSequence.upsert({
      where: {
        tenantId_sequenceKey: { tenantId: gfa.id, sequenceKey: seq.key },
      },
      update: {},
      create: {
        tenantId: gfa.id,
        sequenceKey: seq.key,
        lastValue: seq.val,
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TENANT 4: Royal International School — ENTERPRISE, ACTIVE
  // ═══════════════════════════════════════════════════════════════════════════
  const ris = await prisma.tenant.upsert({
    where: { slug: "royal-international" },
    update: {},
    create: {
      name: "Royal International School",
      slug: "royal-international",
      schoolCode: "RIS",
      phone: "9833445566",
      email: "admin@royalinternational.edu.in",
      city: "Mumbai",
      state: "Maharashtra",
      address: "Juhu, Mumbai",
      subscriptionTier: "ENTERPRISE",
      subscriptionStatus: "ACTIVE",
      subscriptionExpiresAt: new Date("2026-03-31"),
      maxStudents: 5000,
      onboardingCompleted: true,
    },
  });
  console.log("\n✅ Tenant 4:", ris.name);

  const risMain = await prisma.branch.upsert({
    where: { tenantId_code: { tenantId: ris.id, code: "JUHU" } },
    update: {},
    create: {
      tenantId: ris.id,
      name: "Juhu Campus",
      code: "JUHU",
      address: "Plot 12, Juhu Scheme, Mumbai",
      city: "Mumbai",
      phone: "9833445567",
      principalName: "Dr. Anand Kulkarni",
      isMainBranch: true,
    },
  });

  const risSecond = await prisma.branch.upsert({
    where: { tenantId_code: { tenantId: ris.id, code: "ANDHERI" } },
    update: {},
    create: {
      tenantId: ris.id,
      name: "Andheri Campus",
      code: "ANDHERI",
      address: "Link Road, Andheri West, Mumbai",
      city: "Mumbai",
      phone: "9833445570",
      principalName: "Mrs. Deepa Rao",
      isMainBranch: false,
    },
  });

  const risAY = await prisma.academicYear.upsert({
    where: { tenantId_name: { tenantId: ris.id, name: "2024-25" } },
    update: {},
    create: {
      tenantId: ris.id,
      name: "2024-25",
      startDate: new Date("2024-04-01"),
      endDate: new Date("2025-03-31"),
      isCurrent: true,
    },
  });

  // Main branch: classes 6-12
  const risMainClasses: Record<
    number,
    Awaited<ReturnType<typeof createClassWithSections>>
  > = {};
  for (const grade of [6, 7, 8, 9, 10, 11, 12]) {
    risMainClasses[grade] = await createClassWithSections(
      ris.id,
      risMain.id,
      risAY.id,
      grade,
      "CBSE"
    );
  }

  // Second branch: classes 5-8
  const risSecondClasses: Record<
    number,
    Awaited<ReturnType<typeof createClassWithSections>>
  > = {};
  for (const grade of [5, 6, 7, 8]) {
    risSecondClasses[grade] = await createClassWithSections(
      ris.id,
      risSecond.id,
      risAY.id,
      grade,
      "CBSE"
    );
  }
  console.log("  📚 RIS classes created (Juhu: 6-12, Andheri: 5-8)");

  // Tenant Admin
  await prisma.user.upsert({
    where: { uniqueId: "2024ADMRIS001" },
    update: {},
    create: {
      uniqueId: "2024ADMRIS001",
      tenantId: ris.id,
      branchId: risMain.id,
      name: "Dr. Anand Kulkarni",
      email: "principal@royalinternational.edu.in",
      phone: "9833445568",
      passwordHash: pw.schoolPw,
      role: "TENANT_ADMIN",
      mustChangePassword: false,
    },
  });

  // 6 Professors
  const risProfData = [
    { uid: "2024SKDRIS001", name: "Sanjay Khanna", email: "sanjay@ris.edu.in", phone: "9833445580", dob: "1978-03-12", dept: "Mathematics", qual: "M.Sc Mathematics, M.Ed", salary: 65000, branch: "main", mentorGrade: 10 },
    { uid: "2024PRDRIS002", name: "Pooja Rathore", email: "pooja@ris.edu.in", phone: "9833445581", dob: "1984-09-25", dept: "Science", qual: "M.Sc Physics, B.Ed", salary: 55000, branch: "main", mentorGrade: 8 },
    { uid: "2024DMRRIS003", name: "Deepak Mukherjee", email: "deepak@ris.edu.in", phone: "9833445582", dob: "1981-12-01", dept: "English", qual: "M.A English Literature, B.Ed", salary: 58000, branch: "main", mentorGrade: 12 },
    { uid: "2024ASRRIS004", name: "Asha Srinivasan", email: "asha@ris.edu.in", phone: "9833445583", dob: "1986-06-18", dept: "Social Science", qual: "M.A History, B.Ed", salary: 48000, branch: "main", mentorGrade: 7 },
    { uid: "2024RKDRIS005", name: "Rajendra Kumar", email: "rajendra@ris.edu.in", phone: "9833445584", dob: "1979-01-30", dept: "Hindi", qual: "M.A Hindi, B.Ed", salary: 50000, branch: "second", mentorGrade: 6 },
    { uid: "2024NSDRIS006", name: "Nalini Shah", email: "nalini@ris.edu.in", phone: "9833445585", dob: "1990-04-22", dept: "Science", qual: "M.Sc Chemistry, B.Ed", salary: 42000, branch: "second", mentorGrade: 7 },
  ];

  for (const p of risProfData) {
    const branchId = p.branch === "main" ? risMain.id : risSecond.id;
    const classes = p.branch === "main" ? risMainClasses : risSecondClasses;
    const user = await prisma.user.upsert({
      where: { uniqueId: p.uid },
      update: {},
      create: {
        uniqueId: p.uid,
        tenantId: ris.id,
        branchId,
        name: p.name,
        email: p.email,
        phone: p.phone,
        passwordHash: pw.schoolPw,
        role: "PROFESSOR",
        mustChangePassword: false,
        dateOfBirth: new Date(p.dob),
      },
    });
    await prisma.staffProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        employeeCode: p.uid,
        designation: "Senior Teacher",
        department: p.dept,
        qualification: p.qual,
        specializations: [p.dept],
        joiningDate: new Date("2020-04-01"),
        employmentType: "FULL_TIME",
        baseSalary: p.salary,
        salaryComponents: {
          hra: Math.round(p.salary * 0.2),
          da: Math.round(p.salary * 0.1),
          ta: 1600,
        },
        mentorClassId: classes[p.mentorGrade]?.classRecord.id ?? null,
      },
    });
  }
  console.log("  👩‍🏫 RIS 6 professors created");

  // 20 Students
  const risStudentData = [
    // Juhu campus (14 students)
    { uid: "2024CBSE06ARIS001", admNo: "RIS/2024/001", roll: "1", name: "Aadhya Sharma", dob: "2011-01-15", gender: "FEMALE" as const, grade: 6, sec: "A", branch: "main" },
    { uid: "2024CBSE06BRIS002", admNo: "RIS/2024/002", roll: "1", name: "Vihaan Chopra", dob: "2011-06-20", gender: "MALE" as const, grade: 6, sec: "B", branch: "main" },
    { uid: "2024CBSE07ARIS003", admNo: "RIS/2024/003", roll: "1", name: "Saanvi Pillai", dob: "2010-03-11", gender: "FEMALE" as const, grade: 7, sec: "A", branch: "main" },
    { uid: "2024CBSE07BRIS004", admNo: "RIS/2024/004", roll: "1", name: "Reyansh Desai", dob: "2010-08-05", gender: "MALE" as const, grade: 7, sec: "B", branch: "main" },
    { uid: "2024CBSE08ARIS005", admNo: "RIS/2024/005", roll: "1", name: "Anvi Kulkarni", dob: "2009-11-28", gender: "FEMALE" as const, grade: 8, sec: "A", branch: "main" },
    { uid: "2024CBSE08BRIS006", admNo: "RIS/2024/006", roll: "1", name: "Aryan Bhatt", dob: "2009-04-15", gender: "MALE" as const, grade: 8, sec: "B", branch: "main" },
    { uid: "2024CBSE09ARIS007", admNo: "RIS/2024/007", roll: "1", name: "Myra Jain", dob: "2009-02-07", gender: "FEMALE" as const, grade: 9, sec: "A", branch: "main" },
    { uid: "2024CBSE09BRIS008", admNo: "RIS/2024/008", roll: "1", name: "Kiaan Malhotra", dob: "2009-07-30", gender: "MALE" as const, grade: 9, sec: "B", branch: "main" },
    { uid: "2024CBSE10ARIS009", admNo: "RIS/2024/009", roll: "1", name: "Anika Reddy", dob: "2008-05-19", gender: "FEMALE" as const, grade: 10, sec: "A", branch: "main" },
    { uid: "2024CBSE10BRIS010", admNo: "RIS/2024/010", roll: "1", name: "Dhruv Singhania", dob: "2008-10-12", gender: "MALE" as const, grade: 10, sec: "B", branch: "main" },
    { uid: "2024CBSE11ARIS011", admNo: "RIS/2024/011", roll: "1", name: "Zara Khan", dob: "2007-12-03", gender: "FEMALE" as const, grade: 11, sec: "A", branch: "main" },
    { uid: "2024CBSE11BRIS012", admNo: "RIS/2024/012", roll: "1", name: "Advait Thakur", dob: "2007-09-14", gender: "MALE" as const, grade: 11, sec: "B", branch: "main" },
    { uid: "2024CBSE12ARIS013", admNo: "RIS/2024/013", roll: "1", name: "Ira Bose", dob: "2006-08-22", gender: "FEMALE" as const, grade: 12, sec: "A", branch: "main" },
    { uid: "2024CBSE12BRIS014", admNo: "RIS/2024/014", roll: "1", name: "Kabir Ahuja", dob: "2006-03-17", gender: "MALE" as const, grade: 12, sec: "B", branch: "main" },
    // Andheri campus (6 students)
    { uid: "2024CBSE05ARIS015", admNo: "RIS/2024/015", roll: "1", name: "Navya Shetty", dob: "2012-04-09", gender: "FEMALE" as const, grade: 5, sec: "A", branch: "second" },
    { uid: "2024CBSE05BRIS016", admNo: "RIS/2024/016", roll: "1", name: "Ishaan Deshpande", dob: "2012-07-28", gender: "MALE" as const, grade: 5, sec: "B", branch: "second" },
    { uid: "2024CBSE06ARIS017", admNo: "RIS/2024/017", roll: "1", name: "Aarna Nambiar", dob: "2011-10-15", gender: "FEMALE" as const, grade: 6, sec: "A", branch: "second" },
    { uid: "2024CBSE07ARIS018", admNo: "RIS/2024/018", roll: "1", name: "Vivaan Pai", dob: "2010-02-20", gender: "MALE" as const, grade: 7, sec: "A", branch: "second" },
    { uid: "2024CBSE07BRIS019", admNo: "RIS/2024/019", roll: "1", name: "Aarohi Fernandes", dob: "2010-06-11", gender: "FEMALE" as const, grade: 7, sec: "B", branch: "second" },
    { uid: "2024CBSE08ARIS020", admNo: "RIS/2024/020", roll: "1", name: "Atharv Kamat", dob: "2009-09-05", gender: "MALE" as const, grade: 8, sec: "A", branch: "second" },
  ];

  const createdRisStudents: Array<{ id: string; uniqueId: string }> = [];
  for (const s of risStudentData) {
    const branchId = s.branch === "main" ? risMain.id : risSecond.id;
    const classes = s.branch === "main" ? risMainClasses : risSecondClasses;
    const cls = classes[s.grade];
    const sec = s.sec === "A" ? cls.sectionA : cls.sectionB;

    const student = await prisma.student.upsert({
      where: { uniqueId: s.uid },
      update: {},
      create: {
        tenantId: ris.id,
        branchId,
        classId: cls.classRecord.id,
        sectionId: sec.id,
        uniqueId: s.uid,
        admissionNumber: s.admNo,
        rollNumber: s.roll,
        name: s.name,
        dateOfBirth: new Date(s.dob),
        gender: s.gender,
        boardType: "CBSE",
        admissionDate: new Date("2024-04-01"),
        previousPercentage: 70 + Math.floor(Math.random() * 25),
      },
    });
    createdRisStudents.push(student);
  }
  console.log("  🎓 RIS 20 students created");

  // --- RIS Fee Structures ---
  const risTuitionFee = await prisma.feeStructure.upsert({
    where: { id: "ris-tuition-monthly" },
    update: {},
    create: {
      id: "ris-tuition-monthly",
      tenantId: ris.id,
      academicYearId: risAY.id,
      name: "Tuition Fee (Monthly)",
      feeType: "TUITION",
      amount: 12000,
      frequency: "MONTHLY",
      lateFinePerDay: 100,
      dueDate: new Date("2024-04-10"),
      isActive: true,
    },
  });

  const risTransportFee = await prisma.feeStructure.upsert({
    where: { id: "ris-transport-quarterly" },
    update: {},
    create: {
      id: "ris-transport-quarterly",
      tenantId: ris.id,
      academicYearId: risAY.id,
      name: "Transport Fee (Quarterly)",
      feeType: "TRANSPORT",
      amount: 8000,
      frequency: "QUARTERLY",
      lateFinePerDay: 50,
      dueDate: new Date("2024-06-30"),
      isActive: true,
    },
  });

  const risBooksFee = await prisma.feeStructure.upsert({
    where: { id: "ris-books-annual" },
    update: {},
    create: {
      id: "ris-books-annual",
      tenantId: ris.id,
      academicYearId: risAY.id,
      name: "Books & Stationery (Annual)",
      feeType: "BOOKS",
      amount: 5000,
      frequency: "ANNUAL",
      lateFinePerDay: 25,
      dueDate: new Date("2024-05-15"),
      isActive: true,
    },
  });

  // --- RIS Fee Payments (8) ---
  const risFeePayments = [
    { id: "ris-fp-001", studentIdx: 0, fsId: risTuitionFee.id, amount: 12000, total: 12000, paid: 12000, due: "2024-04-10", payDate: "2024-04-05", status: "PAID" as const, method: "UPI" as const, receipt: "RCP-RIS-2024-001", txn: "UPI-RIS-001" },
    { id: "ris-fp-002", studentIdx: 1, fsId: risTuitionFee.id, amount: 12000, total: 12000, paid: 12000, due: "2024-04-10", payDate: "2024-04-09", status: "PAID" as const, method: "NET_BANKING" as const, receipt: "RCP-RIS-2024-002", txn: "NB-RIS-001" },
    { id: "ris-fp-003", studentIdx: 2, fsId: risTuitionFee.id, amount: 12000, total: 12000, paid: 0, due: "2024-05-10", payDate: null, status: "PENDING" as const, method: null, receipt: "RCP-RIS-2024-003", txn: null },
    { id: "ris-fp-004", studentIdx: 3, fsId: risTuitionFee.id, amount: 12000, total: 12500, paid: 0, due: "2024-04-10", payDate: null, status: "OVERDUE" as const, method: null, receipt: "RCP-RIS-2024-004", txn: null },
    { id: "ris-fp-005", studentIdx: 0, fsId: risTransportFee.id, amount: 8000, total: 8000, paid: 8000, due: "2024-06-30", payDate: "2024-06-25", status: "PAID" as const, method: "CARD" as const, receipt: "RCP-RIS-2024-005", txn: "CARD-RIS-001" },
    { id: "ris-fp-006", studentIdx: 4, fsId: risTuitionFee.id, amount: 12000, total: 12000, paid: 6000, due: "2024-04-10", payDate: "2024-04-10", status: "PARTIAL" as const, method: "CASH" as const, receipt: "RCP-RIS-2024-006", txn: null },
    { id: "ris-fp-007", studentIdx: 5, fsId: risBooksFee.id, amount: 5000, total: 5000, paid: 5000, due: "2024-05-15", payDate: "2024-05-10", status: "PAID" as const, method: "UPI" as const, receipt: "RCP-RIS-2024-007", txn: "UPI-RIS-002" },
    { id: "ris-fp-008", studentIdx: 6, fsId: risBooksFee.id, amount: 5000, total: 5000, paid: 0, due: "2024-05-15", payDate: null, status: "OVERDUE" as const, method: null, receipt: "RCP-RIS-2024-008", txn: null },
  ];

  for (const fp of risFeePayments) {
    await prisma.feePayment.upsert({
      where: { id: fp.id },
      update: {},
      create: {
        id: fp.id,
        tenantId: ris.id,
        studentId: createdRisStudents[fp.studentIdx].id,
        feeStructureId: fp.fsId,
        amount: fp.amount,
        lateFine: fp.status === "OVERDUE" ? 500 : 0,
        discount: 0,
        totalAmount: fp.total,
        paidAmount: fp.paid,
        dueDate: new Date(fp.due),
        paymentDate: fp.payDate ? new Date(fp.payDate) : null,
        paymentMethod: fp.method,
        transactionId: fp.txn,
        receiptNumber: fp.receipt,
        status: fp.status,
      },
    });
  }
  console.log("  🧾 RIS 8 fee payments created");

  // RIS Subscription log
  await prisma.subscriptionLog.upsert({
    where: { id: "ris-sub-001" },
    update: {},
    create: {
      id: "ris-sub-001",
      tenantId: ris.id,
      action: "SUBSCRIBED",
      tier: "ENTERPRISE",
      amount: 100000,
      notes: "Enterprise plan — 2-year contract",
      createdAt: new Date("2024-04-01"),
    },
  });

  // RIS ID Sequences
  for (const seq of [
    { key: "STUDENT_2024_5_A", val: 1 },
    { key: "STUDENT_2024_5_B", val: 1 },
    { key: "STUDENT_2024_6_A", val: 2 },
    { key: "STUDENT_2024_6_B", val: 1 },
    { key: "STUDENT_2024_7_A", val: 2 },
    { key: "STUDENT_2024_7_B", val: 2 },
    { key: "STUDENT_2024_8_A", val: 2 },
    { key: "STUDENT_2024_8_B", val: 1 },
    { key: "STUDENT_2024_9_A", val: 1 },
    { key: "STUDENT_2024_9_B", val: 1 },
    { key: "STUDENT_2024_10_A", val: 1 },
    { key: "STUDENT_2024_10_B", val: 1 },
    { key: "STUDENT_2024_11_A", val: 1 },
    { key: "STUDENT_2024_11_B", val: 1 },
    { key: "STUDENT_2024_12_A", val: 1 },
    { key: "STUDENT_2024_12_B", val: 1 },
    { key: "STAFF_2024", val: 6 },
  ]) {
    await prisma.idSequence.upsert({
      where: {
        tenantId_sequenceKey: { tenantId: ris.id, sequenceKey: seq.key },
      },
      update: {},
      create: {
        tenantId: ris.id,
        sequenceKey: seq.key,
        lastValue: seq.val,
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TENANT 5: Sunrise Public School — STANDARD, PAST_DUE
  // ═══════════════════════════════════════════════════════════════════════════
  const sps = await prisma.tenant.upsert({
    where: { slug: "sunrise-school" },
    update: {},
    create: {
      name: "Sunrise Public School",
      slug: "sunrise-school",
      schoolCode: "SPS",
      phone: "9744556677",
      email: "admin@sunrise.edu.in",
      city: "Jaipur",
      state: "Rajasthan",
      subscriptionTier: "STANDARD",
      subscriptionStatus: "PAST_DUE",
      subscriptionExpiresAt: new Date("2025-02-28"),
      maxStudents: 1000,
      onboardingCompleted: true,
    },
  });
  console.log("\n✅ Tenant 5:", sps.name);

  const spsBranch = await prisma.branch.upsert({
    where: { tenantId_code: { tenantId: sps.id, code: "MAIN" } },
    update: {},
    create: {
      tenantId: sps.id,
      name: "Main Campus",
      code: "MAIN",
      address: "MI Road, Jaipur",
      city: "Jaipur",
      phone: "9744556678",
      principalName: "Mr. Hemant Pareek",
      isMainBranch: true,
    },
  });

  const spsAY = await prisma.academicYear.upsert({
    where: { tenantId_name: { tenantId: sps.id, name: "2024-25" } },
    update: {},
    create: {
      tenantId: sps.id,
      name: "2024-25",
      startDate: new Date("2024-04-01"),
      endDate: new Date("2025-03-31"),
      isCurrent: true,
    },
  });

  const spsClasses: Record<
    number,
    Awaited<ReturnType<typeof createClassWithSections>>
  > = {};
  for (const grade of [6, 7, 8]) {
    spsClasses[grade] = await createClassWithSections(
      sps.id,
      spsBranch.id,
      spsAY.id,
      grade,
      "CBSE"
    );
  }

  // Tenant Admin
  await prisma.user.upsert({
    where: { uniqueId: "2024ADMSPS001" },
    update: {},
    create: {
      uniqueId: "2024ADMSPS001",
      tenantId: sps.id,
      branchId: spsBranch.id,
      name: "Hemant Pareek",
      email: "principal@sunrise.edu.in",
      phone: "9744556679",
      passwordHash: pw.schoolPw,
      role: "TENANT_ADMIN",
      mustChangePassword: false,
    },
  });

  // 5 Students
  const spsStudentData = [
    { uid: "2024CBSE06ASPS001", admNo: "SPS/2024/001", roll: "1", name: "Lakshya Shekhawat", dob: "2011-07-14", gender: "MALE" as const, grade: 6, sec: "A" },
    { uid: "2024CBSE06BSPS002", admNo: "SPS/2024/002", roll: "1", name: "Mansi Rathore", dob: "2011-11-22", gender: "FEMALE" as const, grade: 6, sec: "B" },
    { uid: "2024CBSE07ASPS003", admNo: "SPS/2024/003", roll: "1", name: "Devendra Bhatt", dob: "2010-03-05", gender: "MALE" as const, grade: 7, sec: "A" },
    { uid: "2024CBSE07BSPS004", admNo: "SPS/2024/004", roll: "1", name: "Pooja Meena", dob: "2010-09-18", gender: "FEMALE" as const, grade: 7, sec: "B" },
    { uid: "2024CBSE08ASPS005", admNo: "SPS/2024/005", roll: "1", name: "Arjun Solanki", dob: "2009-06-30", gender: "MALE" as const, grade: 8, sec: "A" },
  ];

  for (const s of spsStudentData) {
    const cls = spsClasses[s.grade];
    const sec = s.sec === "A" ? cls.sectionA : cls.sectionB;
    await prisma.student.upsert({
      where: { uniqueId: s.uid },
      update: {},
      create: {
        tenantId: sps.id,
        branchId: spsBranch.id,
        classId: cls.classRecord.id,
        sectionId: sec.id,
        uniqueId: s.uid,
        admissionNumber: s.admNo,
        rollNumber: s.roll,
        name: s.name,
        dateOfBirth: new Date(s.dob),
        gender: s.gender,
        boardType: "CBSE",
        admissionDate: new Date("2024-04-01"),
      },
    });
  }
  console.log("  🎓 SPS 5 students created");

  // Subscription log — shows past_due situation
  await prisma.subscriptionLog.upsert({
    where: { id: "sps-sub-001" },
    update: {},
    create: {
      id: "sps-sub-001",
      tenantId: sps.id,
      action: "SUBSCRIBED",
      tier: "STANDARD",
      amount: 15000,
      notes: "Annual STANDARD plan purchased",
      createdAt: new Date("2024-03-01"),
    },
  });

  await prisma.subscriptionLog.upsert({
    where: { id: "sps-sub-002" },
    update: {},
    create: {
      id: "sps-sub-002",
      tenantId: sps.id,
      action: "PAYMENT_FAILED",
      tier: "STANDARD",
      amount: 15000,
      notes: "Renewal payment failed — card declined",
      createdAt: new Date("2025-03-01"),
    },
  });

  // SPS ID Sequences
  for (const seq of [
    { key: "STUDENT_2024_6_A", val: 1 },
    { key: "STUDENT_2024_6_B", val: 1 },
    { key: "STUDENT_2024_7_A", val: 1 },
    { key: "STUDENT_2024_7_B", val: 1 },
    { key: "STUDENT_2024_8_A", val: 1 },
    { key: "STAFF_2024", val: 0 },
  ]) {
    await prisma.idSequence.upsert({
      where: {
        tenantId_sequenceKey: { tenantId: sps.id, sequenceKey: seq.key },
      },
      update: {},
      create: {
        tenantId: sps.id,
        sequenceKey: seq.key,
        lastValue: seq.val,
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // DONE
  // ═══════════════════════════════════════════════════════════════════════════
  console.log("\n🎉 Seed complete!\n");
  console.log("Login credentials:");
  console.log("─────────────────────────────────────────────────────────────");
  console.log("Super Admin:         ID=SUPERADMIN001          PW=SuperAdmin@123");
  console.log("─────────────────────────────────────────────────────────────");
  console.log("DPS Admin:           ID=2024ADMDPS001          PW=DPS@2024");
  console.log("DPS Professor:       ID=2024AKSDPS001          PW=Prof@2024");
  console.log("DPS Parent:          ID=2024PRNDPS001          PW=25092010 (DOB)");
  console.log("─────────────────────────────────────────────────────────────");
  console.log("St. Mary's Admin:    ID=2024ADMSMC001          PW=School@2024");
  console.log("Greenfield Admin:    ID=2024ADMGFA001          PW=School@2024");
  console.log("Royal Intl Admin:    ID=2024ADMRIS001          PW=School@2024");
  console.log("Sunrise Admin:       ID=2024ADMSPS001          PW=School@2024");
  console.log("─────────────────────────────────────────────────────────────");
  console.log("\nTenants: DPS(PREMIUM) | St. Mary's(STANDARD) | Greenfield(TRIAL) | Royal(ENTERPRISE) | Sunrise(PAST_DUE)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
