import { z } from "zod";

export const submitAttendanceSchema = z.object({
  classId: z.string().cuid(),
  sectionId: z.string().cuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date format: YYYY-MM-DD"),
  attendances: z.array(
    z.object({
      studentId: z.string().cuid(),
      status: z.enum(["PRESENT", "ABSENT", "LATE"]),
    })
  ).min(1, "At least one attendance record required"),
});

export const staffSelfAttendanceSchema = z.object({
  status: z.enum(["PRESENT", "ABSENT"]),
});

export type SubmitAttendanceInput = z.infer<typeof submitAttendanceSchema>;
