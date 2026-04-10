import { z } from "zod";

export const submitMarksSchema = z.object({
  examId: z.string().cuid(),
  subjectId: z.string().cuid(),
  entries: z.array(
    z.object({
      studentId: z.string().cuid(),
      marksObtained: z.number().min(0, "Marks cannot be negative"),
      remarks: z.string().max(200).optional(),
    })
  ).min(1, "At least one entry required"),
});

export type SubmitMarksInput = z.infer<typeof submitMarksSchema>;
