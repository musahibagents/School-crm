import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import NewLeaveClient from "./new-leave-client";

export default async function NewLeavePage({
  params,
}: {
  params: Promise<{ schoolCode: string }>;
}) {
  const { schoolCode } = await params;
  const session = await requireRole(["PARENT"]);
  const userId = session.user.id!;

  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId },
    include: {
      guardianStudents: {
        where: { canApplyLeave: true, student: { isActive: true } },
        include: {
          student: { include: { class: true, section: true } },
        },
      },
    },
  });
  if (!guardianProfile) return notFound();

  const children = guardianProfile.guardianStudents.map((gs) => ({
    id: gs.student.id,
    name: gs.student.name,
    className: [gs.student.class?.name, gs.student.section ? `Sec ${gs.student.section.name}` : ""]
      .filter(Boolean)
      .join(" · "),
  }));

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Breadcrumb ─────────────────────────────── */}
      <Link
        href={`/schools/${schoolCode}/parent/leaves`}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        Leave Applications
      </Link>

      {children.length === 0 ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-6 text-center">
            <p className="text-sm text-amber-700">
              No children linked to your account with leave permission. Please contact school administration.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Apply for Leave</CardTitle>
            <CardDescription>
              Submit a leave application for your child. A live photo and digital signature are required.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NewLeaveClient children={children} schoolCode={schoolCode} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
