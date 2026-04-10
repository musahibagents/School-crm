import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { PromotionClient } from "./_components/PromotionClient";

export default async function StudentPromotionPage() {
  const session = await requireRole(["TENANT_ADMIN"]);
  const tenantId = session.user.tenantId!;

  const [classes, academicYears] = await Promise.all([
    prisma.class.findMany({
      where: { tenantId },
      include: { sections: { orderBy: { name: "asc" } } },
      orderBy: { numericGrade: "asc" },
    }),
    prisma.academicYear.findMany({
      where: { tenantId },
      orderBy: { startDate: "desc" },
    }),
  ]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold font-display text-foreground">
        Student Promotion
      </h1>
      <PromotionClient
        tenantId={tenantId}
        classes={classes.map((c) => ({
          id: c.id,
          name: c.name,
          numericGrade: c.numericGrade,
          sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
        }))}
        academicYears={academicYears.map((y) => ({
          id: y.id,
          name: y.name,
          isCurrent: y.isCurrent,
        }))}
      />
    </div>
  );
}
