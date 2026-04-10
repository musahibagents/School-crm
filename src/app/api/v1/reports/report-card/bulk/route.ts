import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { renderToBuffer } from "@react-pdf/renderer";
import { ReportCardPages } from "@/components/pdf/report-card-pages";
import { buildReportCardData } from "../route";
import React from "react";
import { z } from "zod";

const bulkSchema = z.object({
  tenantId: z.string(),
  classId: z.string(),
  sectionId: z.string().optional(),
  academicYearId: z.string(),
});

// POST /api/v1/reports/report-card/bulk
// Generates report cards for all students in a class/section as a single multi-page PDF
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only TENANT_ADMIN or SUPER_ADMIN
  if (!["TENANT_ADMIN", "SUPER_ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { tenantId, classId, sectionId, academicYearId } = parsed.data;

  // Tenant isolation
  if (session.user.role !== "SUPER_ADMIN" && session.user.tenantId !== tenantId) {
    return NextResponse.json({ error: "Forbidden: tenant mismatch" }, { status: 403 });
  }

  // Fetch all active students in the class/section
  const students = await prisma.student.findMany({
    where: {
      tenantId,
      classId,
      ...(sectionId ? { sectionId } : {}),
      isActive: true,
      status: "ACTIVE",
    },
    select: { id: true, name: true, admissionNumber: true },
    orderBy: [{ rollNumber: "asc" }, { name: "asc" }],
  });

  if (students.length === 0) {
    return NextResponse.json(
      { error: "No students found for this class/section" },
      { status: 404 }
    );
  }

  // Fetch class name and academic year for filename
  const [classInfo, academicYear] = await Promise.all([
    prisma.class.findUnique({
      where: { id: classId },
      select: { name: true },
    }),
    prisma.academicYear.findUnique({
      where: { id: academicYearId },
      select: { name: true },
    }),
  ]);

  try {
    // Build report card data for each student
    const allData = [];
    for (const student of students) {
      try {
        const data = await buildReportCardData(student.id, academicYearId, tenantId);
        allData.push(data);
      } catch (err) {
        console.error(`Failed to build report card for student ${student.id}:`, err);
        // Skip students with errors rather than failing the whole batch
      }
    }

    if (allData.length === 0) {
      return NextResponse.json(
        { error: "Failed to generate report cards for any student" },
        { status: 500 }
      );
    }

    // Render a single multi-page PDF (one page per student)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdfElement = React.createElement(ReportCardPages, { students: allData });
    const pdfBuffer = await renderToBuffer(pdfElement as any);

    const sectionSuffix = sectionId ? "-section" : "";
    const filename = `report-cards-${classInfo?.name ?? "class"}${sectionSuffix}-${academicYear?.name ?? "year"}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(pdfBuffer.length),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Bulk report card generation failed:", message);
    return NextResponse.json(
      { error: "Failed to generate report cards", details: message },
      { status: 500 }
    );
  }
}
