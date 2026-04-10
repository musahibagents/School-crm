import { z } from "zod";

// Reusable validators for Indian school context

export const indianPhoneSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, "Must be a valid 10-digit Indian mobile number");

export const aadharSchema = z
  .string()
  .regex(/^\d{12}$/, "Aadhaar number must be exactly 12 digits");

export const schoolCodeSchema = z
  .string()
  .min(2)
  .max(6)
  .regex(/^[A-Z]+$/, "School code must be 2-6 uppercase letters");

export const admissionNumberSchema = z
  .string()
  .min(1, "Admission number is required")
  .max(50);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
});

export const dateRangeSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const tenantIdSchema = z.string().cuid("Invalid tenant ID");

export type PaginationInput = z.infer<typeof paginationSchema>;
