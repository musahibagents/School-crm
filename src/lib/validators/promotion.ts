import { z } from "zod";

export const promoteStudentsSchema = z.object({
  tenantId: z.string(),
  fromClassId: z.string(),
  toClassId: z.string(),
  toSectionId: z.string().optional(),
  fromAcademicYearId: z.string(),
  toAcademicYearId: z.string(),
  studentIds: z.array(z.string()).min(1),
  remarks: z.string().optional(),
});

export type PromoteStudentsInput = z.infer<typeof promoteStudentsSchema>;
