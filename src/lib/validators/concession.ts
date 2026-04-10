import { z } from "zod";

export const createConcessionSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  type: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
  value: z.number().positive("Value must be positive"),
  applicableFeeTypes: z.array(z.string()).min(1, "At least one fee type is required"),
  isActive: z.boolean().optional(),
});

export const assignConcessionSchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  concessionId: z.string().min(1, "Concession ID is required"),
  validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  validTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
    .optional(),
  remarks: z.string().max(500).optional(),
});

export type CreateConcessionInput = z.infer<typeof createConcessionSchema>;
export type AssignConcessionInput = z.infer<typeof assignConcessionSchema>;
