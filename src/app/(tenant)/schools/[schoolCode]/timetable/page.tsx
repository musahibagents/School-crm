import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Calendar, Settings, BookOpen } from "lucide-react";
import TimetableGrid, { type TimetableSlot } from "./_components/TimetableGrid";
import TimetableFilters from "./_components/TimetableFilters";

interface Props {
  params: { schoolCode: string };
}

export default async function TimetablePage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR"]);
  const tenantId = session.user.tenantId!;
  const role = session.user.role;
  const userId = session.user.id!;

  if (!tenantId) redirect("/login");

  const classes = await prisma.class.findMany({
    where: { tenantId },
    include: { sections: true },
    orderBy: { numericGrade: "asc" },
  });

  let mySlots: TimetableSlot[] = [];
  if (role === "PROFESSOR") {
    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId },
    });
    if (staffProfile) {
      const rawSlots = await prisma.timetableSlot.findMany({
        where: { tenantId, staffProfileId: staffProfile.id },
        include: {
          subject: { select: { name: true, code: true } },
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
      });
      mySlots = rawSlots.map((s) => ({
        id: s.id,
        dayOfWeek: s.dayOfWeek,
        periodNumber: s.periodNumber,
        startTime: s.startTime,
        room: s.room,
        isAdditionalClass: s.isAdditionalClass,
        subject: { name: s.subject.name, code: s.subject.code ?? undefined },
        class: { name: s.class.name },
        section: s.section ? { name: s.section.name } : null,
      }));
    }
  }

  const isProfessor = role === "PROFESSOR";
  const isAdmin = role === "TENANT_ADMIN";

  const classesData = classes.map((c) => ({
    id: c.id,
    name: c.name,
    numericGrade: c.numericGrade,
    sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
  }));

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Calendar className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-foreground">
              {isProfessor ? "My Timetable" : "Timetable"}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {isProfessor
                ? "View your weekly class schedule"
                : "View class timetables across the school"}
            </p>
          </div>
        </div>
        {isAdmin && (
          <Link
            href={`/schools/${params.schoolCode}/timetable/manage`}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
          >
            <Settings className="h-4 w-4" />
            Manage Timetable
          </Link>
        )}
      </div>

      {/* PROFESSOR view: show their timetable directly */}
      {isProfessor && mySlots.length > 0 && <TimetableGrid slots={mySlots} />}

      {isProfessor && mySlots.length === 0 && (
        <div className="bg-white rounded-lg border border-border shadow-sm p-12 text-center">
          <div className="flex justify-center mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted">
              <BookOpen className="h-6 w-6 text-muted-foreground" />
            </div>
          </div>
          <p className="text-sm font-medium text-foreground">
            No timetable configured yet.
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Contact your admin to set up the timetable.
          </p>
        </div>
      )}

      {/* ADMIN view: class/section selector with client-side fetching */}
      {isAdmin && (
        <TimetableFilters
          classes={classesData}
          schoolCode={params.schoolCode}
          tenantId={tenantId}
        />
      )}
    </div>
  );
}
