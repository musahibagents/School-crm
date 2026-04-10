import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";
import AttendanceClient from "./AttendanceClient";

interface Props {
  params: { schoolCode: string };
  searchParams: { date?: string; classId?: string; sectionId?: string };
}

export default async function AttendancePage({ params, searchParams }: Props) {
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR"]);
  const { tenantId, id: userId } = session.user;

  if (!tenantId) redirect("/login");

  const today = new Date().toISOString().split("T")[0]!;
  const selectedDate = searchParams.date ?? today;
  const selectedClassId = searchParams.classId;
  const selectedSectionId = searchParams.sectionId;

  // Get professor's staff profile
  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: { id: true },
  });

  // Get classes professor is assigned to (via SubjectAssignment)
  let assignedClassIds: string[] = [];
  let periodSubjects: Array<{
    periodNumber: number;
    subjectId: string;
    subjectName: string;
    classId: string;
  }> = [];

  if (session.user.role === "PROFESSOR" && staffProfile) {
    const assignments = await prisma.subjectAssignment.findMany({
      where: { staffProfileId: staffProfile.id },
      include: { subject: { select: { id: true, classId: true, name: true } } },
    });
    assignedClassIds = Array.from(new Set(assignments.map((a) => a.subject.classId)));

    // Fetch timetable slots for this teacher to get period-subject mapping
    const timetableSlots = await prisma.timetableSlot.findMany({
      where: {
        tenantId,
        staffProfileId: staffProfile.id,
        ...(selectedClassId ? { classId: selectedClassId } : {}),
      },
      include: {
        subject: { select: { id: true, name: true } },
      },
      orderBy: { periodNumber: "asc" },
    });

    // Build unique period-subject combos
    const seen = new Set<string>();
    for (const slot of timetableSlots) {
      const key = `${slot.periodNumber}-${slot.subjectId}-${slot.classId}`;
      if (!seen.has(key) && slot.subject) {
        seen.add(key);
        periodSubjects.push({
          periodNumber: slot.periodNumber,
          subjectId: slot.subjectId ?? "",
          subjectName: slot.subject.name,
          classId: slot.classId,
        });
      }
    }
  } else if (session.user.role === "TENANT_ADMIN") {
    // Admin can see all timetable slots for selected class
    if (selectedClassId) {
      const timetableSlots = await prisma.timetableSlot.findMany({
        where: {
          tenantId,
          classId: selectedClassId,
        },
        include: {
          subject: { select: { id: true, name: true } },
        },
        orderBy: { periodNumber: "asc" },
      });

      const seen = new Set<string>();
      for (const slot of timetableSlots) {
        const key = `${slot.periodNumber}-${slot.subjectId}-${slot.classId}`;
        if (!seen.has(key) && slot.subject) {
          seen.add(key);
          periodSubjects.push({
            periodNumber: slot.periodNumber,
            subjectId: slot.subjectId ?? "",
            subjectName: slot.subject.name,
            classId: slot.classId,
          });
        }
      }
    }
  }

  // Fetch classes (professor sees only assigned; admin sees all)
  const classes = await prisma.class.findMany({
    where: {
      tenantId,
      branchId: session.user.branchId ?? undefined,
      ...(session.user.role === "PROFESSOR" && assignedClassIds.length > 0
        ? { id: { in: assignedClassIds } }
        : {}),
    },
    include: {
      sections: { orderBy: { name: "asc" } },
    },
    orderBy: { numericGrade: "asc" },
  });

  // Fetch students and existing attendance if class is selected
  let students: Array<{
    id: string;
    name: string;
    admissionNumber: string;
    uniqueId: string;
    rollNumber: string | null;
    photoUrl: string | null;
    attendance: {
      id: string;
      status: string;
      smsNotified: boolean;
    } | null;
  }> = [];

  let isFinalized = false;

  if (selectedClassId) {
    const studentsData = await prisma.student.findMany({
      where: {
        tenantId,
        classId: selectedClassId,
        ...(selectedSectionId ? { sectionId: selectedSectionId } : {}),
        isActive: true,
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        admissionNumber: true,
        uniqueId: true,
        rollNumber: true,
        photoUrl: true,
      },
      orderBy: [{ rollNumber: "asc" }, { name: "asc" }],
    });

    const attendanceDate = new Date(selectedDate);
    const existingAttendance = await prisma.attendance.findMany({
      where: {
        tenantId,
        studentId: { in: studentsData.map((s) => s.id) },
        date: attendanceDate,
      },
      select: { id: true, studentId: true, status: true, smsNotified: true },
    });

    const attendanceMap = new Map(existingAttendance.map((a) => [a.studentId, a]));

    students = studentsData.map((s) => ({
      ...s,
      attendance: attendanceMap.has(s.id)
        ? {
            id: attendanceMap.get(s.id)!.id,
            status: attendanceMap.get(s.id)!.status,
            smsNotified: attendanceMap.get(s.id)!.smsNotified,
          }
        : null,
    }));

    isFinalized = existingAttendance.length === studentsData.length && studentsData.length > 0;
  }

  return (
    <div className="space-y-6 p-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Attendance</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Mark daily or period-wise student attendance
          </p>
        </div>
        {session.user.role === "TENANT_ADMIN" && (
          <a
            href={`/schools/${params.schoolCode}/attendance/reports`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
          >
            <BarChart3 className="w-4 h-4" />
            Attendance Reports
          </a>
        )}
      </div>

      <AttendanceClient
        tenantId={tenantId}
        schoolCode={params.schoolCode}
        classes={classes.map((c) => ({
          id: c.id,
          name: c.name,
          numericGrade: c.numericGrade,
          sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
        }))}
        initialStudents={students}
        initialDate={selectedDate}
        initialClassId={selectedClassId ?? ""}
        initialSectionId={selectedSectionId ?? ""}
        isFinalized={isFinalized}
        periodSubjects={periodSubjects}
      />
    </div>
  );
}
