import { z } from "zod";

export const createFeeStructureSchema = z.object({
  name: z.string().min(1).max(100), // e.g. "Tuition Fee", "Transport Fee"
  feeType: z.enum(["TUITION", "TRANSPORT", "EXAM", "LIBRARY", "LAB", "SPORTS", "UNIFORM", "OTHER"]),
  amount: z.number().positive("Amount must be positive"),
  frequency: z.enum(["MONTHLY", "QUARTERLY", "HALF_YEARLY", "YEARLY", "ONE_TIME"]),
  classId: z.string().cuid().optional(), // optional — applies to all classes if not set
  dueDay: z.number().int().min(1).max(28).default(10), // day of month payment is due
  academicYearId: z.string().cuid(),
});

export const recordPaymentSchema = z.object({
  feePaymentId: z.string().cuid(),
  amount: z.number().positive(),
  paymentMode: z.enum(["CASH", "UPI", "NEFT", "CHEQUE", "DD", "ONLINE"]),
  transactionId: z.string().max(100).optional(),
  receivedBy: z.string().max(100).optional(),
  remarks: z.string().max(500).optional(),
});

export const generateSalarySchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2030),
});

export type CreateFeeStructureInput = z.infer<typeof createFeeStructureSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
