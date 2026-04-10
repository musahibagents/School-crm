import { z } from "zod";

export const createLeaveSchema = z.object({
  leaveType: z.enum(["MEDICAL", "CASUAL", "BEREAVEMENT", "OTHER"]),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(5, "Reason must be at least 5 characters").max(1000),
  // For parent leaves only
  studentId: z.string().cuid().optional(),
  photoUrl: z.string().optional(),
  signatureDataUrl: z.string().optional(),
  certificateUrl: z.string().optional(),
}).refine(
  (data) => new Date(data.fromDate) <= new Date(data.toDate),
  { message: "From date must be before or equal to To date", path: ["toDate"] }
);

export const approveLeaveSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  adminRemarks: z.string().max(500).optional(),
});

export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;
export type ApproveLeaveInput = z.infer<typeof approveLeaveSchema>;
