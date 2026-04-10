import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileBarChart } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import ParentReportCard from "./_components/ParentReportCard";

interface Props {
  params: Promise<{ schoolCode: string }>;
}

export default async function ParentPerformanceReportsPage({ params }: Props) {
  const { schoolCode } = await params;
  const session = await requireRole(["PARENT"]);
  const userId = session.user.id!;
  const tenantId = session.user.tenantId;

  if (!tenantId) redirect("/login");

  const guardianProfile = await prisma.guardianProfile.findUnique({
    where: { userId },
    include: {
      guardianStudents: {
        where: { student: { isActive: true } },
        include: {
          student: {
            include: {
              class: { select: { name: true } },
              section: { select: { name: true } },
              performanceReports: {
                where: { isSharedWithParent: true },
                orderBy: { generatedAt: "desc" },
                take: 10,
              },
            },
          },
        },
        orderBy: { isPrimary: "desc" },
      },
    },
  });

  const children = guardianProfile?.guardianStudents.map((gs) => gs.student) ?? [];

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-6 px-4 lg:px-0">
      {/* ── Breadcrumb ─────────────────────────────── */}
      <Link
        href={`/schools/${schoolCode}/parent/dashboard`}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      {/* ── Page Header ─────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Performance Reports</h1>
        <p className="text-sm text-muted-foreground mt-1">
          View AI-generated performance reports for your children
        </p>
      </div>

      {/* ── Content ─────────────────────────────────── */}
      {children.length === 0 ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-6 text-center">
            <p className="text-sm text-amber-700">
              No children linked to your account. Please contact school administration.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {children.map((child) => (
            <ParentReportCard
              key={child.id}
              child={{
                id: child.id,
                name: child.name,
                className: child.class?.name ?? "",
                sectionName: child.section?.name ?? "",
              }}
              reports={child.performanceReports.map((r) => ({
                id: r.id,
                period: r.period,
                reportType: r.reportType,
                content: r.content,
                generatedAt: r.generatedAt.toISOString(),
                aiGenerated: r.aiGenerated,
              }))}
              schoolCode={schoolCode}
            />
          ))}
        </div>
      )}
    </div>
  );
}
