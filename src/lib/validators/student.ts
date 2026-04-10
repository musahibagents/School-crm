import { z } from "zod";

export const createStudentSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date format: YYYY-MM-DD"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  bloodGroup: z.string().optional(),
  aadharNumber: z.string().regex(/^\d{12}$/, "Aadhaar must be 12 digits").optional(),
  admissionNumber: z.string().min(1, "Admission number required").max(50),
  classId: z.string().cuid(),
  sectionId: z.string().cuid(),
  academicYearId: z.string().cuid(),
  branchId: z.string().cuid().optional(),
  admissionDate: z.string().optional(),
  address: z.string().max(500).optional(),
  // Guardian info (for creating parent alongside student)
  guardianName: z.string().min(2).max(100),
  guardianPhone: z.string().regex(/^[6-9]\d{9}$/, "Invalid Indian mobile number"),
  guardianEmail: z.string().email().optional().or(z.literal("")),
  guardianRelationship: z.enum(["FATHER", "MOTHER", "GUARDIAN", "OTHER"]).default("FATHER"),
});

export const importStudentRowSchema = z.object({
  name: z.string().min(1, "Name required"),
  dateOfBirth: z.string().min(1, "DOB required"),
  gender: z.enum(["MALE", "FEMALE", "OTHER", "M", "F"]).transform((v) => {
    if (v === "M") return "MALE";
    if (v === "F") return "FEMALE";
    return v;
  }),
  admissionNumber: z.string().min(1, "Admission number required"),
  className: z.string().min(1, "Class required"),
  sectionName: z.string().min(1, "Section required"),
  guardianName: z.string().min(1, "Guardian name required"),
  guardianPhone: z.string().regex(/^[6-9]\d{9}$/, "Invalid phone"),
  guardianEmail: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type ImportStudentRow = z.infer<typeof importStudentRowSchema>;
