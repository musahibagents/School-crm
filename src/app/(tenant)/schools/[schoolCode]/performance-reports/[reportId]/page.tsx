import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import ReportActions from "./_components/ReportActions";

interface Props {
  params: { schoolCode: string; reportId: string };
}

export default async function PerformanceReportDetailPage({ params }: Props) {
  const session = await requireRole(["TENANT_ADMIN", "PROFESSOR", "PARENT"]);
  const { tenantId, role } = session.user;

  if (!tenantId) redirect("/login");

  const report = await prisma.performanceReport.findUnique({
    where: { id: params.reportId },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          uniqueId: true,
          admissionNumber: true,
          photoUrl: true,
          dateOfBirth: true,
          rollNumber: true,
          class: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
          attendances: {
            where: {
              date: {
                gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
              },
            },
          },
        },
      },
    },
  });

  if (!report || report.tenantId !== tenantId) {
    notFound();
  }

  // PARENT: can only view their children's reports
  if (role === "PARENT") {
    const guardianProfile = await prisma.guardianProfile.findUnique({
      where: { userId: session.user.id! },
      include: { guardianStudents: { select: { studentId: true } } },
    });
    const childIds = guardianProfile?.guardianStudents.map((gs) => gs.studentId) ?? [];
    if (!report.studentId || !childIds.includes(report.studentId)) {
      notFound();
    }
  }

  // Attendance summary
  const attendances = report.student?.attendances ?? [];
  const totalDays = attendances.length;
  const presentDays = attendances.filter(
    (a) => a.status === "PRESENT" || a.status === "LATE"
  ).length;
  const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  const backUrl =
    role === "PARENT"
      ? `/schools/${params.schoolCode}/parent/performance-reports`
      : `/schools/${params.schoolCode}/performance-reports`;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <div className="mb-6">
        <Link
          href={backUrl}
          className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Reports
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Report Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Header */}
          <div className="bg-white rounded-xl border p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h1 className="text-xl font-bold text-foreground">Performance Report</h1>
                <p className="text-sm text-gray-500 mt-1">
                  {report.period} &middot;{" "}
                  {report.reportType === "STUDENT_WEEKLY" ? "Weekly" : "Monthly"} Report
                </p>
              </div>
              <div className="flex items-center gap-2">
                {report.isSharedWithParent ? (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                    Shared with Parent
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                    Generated
                  </span>
                )}
                {report.aiGenerated && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700">
                    AI Generated
                  </span>
                )}
              </div>
            </div>

            {/* Report Content */}
            <div className="prose prose-gray max-w-none">
              <div className="bg-gray-50 rounded-lg p-6 border border-gray-100">
                {report.content.split("\n").map((paragraph, idx) => {
                  const trimmed = paragraph.trim();
                  if (!trimmed) return null;
                  return (
                    <p
                      key={idx}
                      className="text-gray-800 leading-relaxed mb-3 last:mb-0"
                      style={{ fontFamily: "'Georgia', 'Times New Roman', serif" }}
                    >
                      {trimmed}
                    </p>
                  );
                })}
              </div>
            </div>

            {/* Metadata */}
            <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
              <span>
                Generated on{" "}
                {new Date(report.generatedAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              {report.sharedAt && (
                <span>
                  Shared on{" "}
                  {new Date(report.sharedAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          {(role === "TENANT_ADMIN" || role === "SUPER_ADMIN") && (
            <ReportActions
              reportId={report.id}
              isShared={report.isSharedWithParent}
              schoolCode={params.schoolCode}
            />
          )}
        </div>

        {/* Student Sidebar */}
        <div className="space-y-4">
          {report.student && (
            <>
              {/* Student Card */}
              <div className="bg-white rounded-xl border p-6">
                <div className="flex flex-col items-center text-center mb-4">
                  {report.student.photoUrl ? (
                    <img
                      src={report.student.photoUrl}
                      alt={report.student.name}
                      className="w-20 h-20 rounded-full object-cover mb-3 border-2 border-gray-200"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center mb-3 border-2 border-blue-200">
                      <span className="text-2xl font-bold text-blue-600">
                        {report.student.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <h2 className="text-lg font-semibold text-foreground">
                    {report.student.name}
                  </h2>
                  <p className="text-sm text-gray-500">
                    {report.student.class?.name ?? ""}
                    {report.student.section ? ` - ${report.student.section.name}` : ""}
                  </p>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Student ID</span>
                    <span className="font-mono text-gray-700 text-xs">{report.student.uniqueId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Admission No</span>
                    <span className="text-gray-700">{report.student.admissionNumber}</span>
                  </div>
                  {report.student.rollNumber && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Roll Number</span>
                      <span className="text-gray-700">{report.student.rollNumber}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Attendance Card */}
              <div className="bg-white rounded-xl border p-6">
                <h3 className="text-sm font-semibold text-foreground mb-3">
                  Attendance (Last 30 Days)
                </h3>
                <div className="flex items-center justify-center mb-4">
                  <div className="relative w-24 h-24">
                    <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 36 36">
                      <circle
                        cx="18"
                        cy="18"
                        r="16"
                        fill="none"
                        stroke="#f3f4f6"
                        strokeWidth="3"
                      />
                      <circle
                        cx="18"
                        cy="18"
                        r="16"
                        fill="none"
                        stroke={attendancePercentage >= 75 ? "#22c55e" : "#ef4444"}
                        strokeWidth="3"
                        strokeDasharray={`${(attendancePercentage / 100) * 100.53} 100.53`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-bold text-foreground">
                        {attendancePercentage}%
                      </span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="bg-green-50 rounded-lg p-2">
                    <p className="text-xs text-gray-500">Present</p>
                    <p className="text-lg font-bold text-green-600">{presentDays}</p>
                  </div>
                  <div className="bg-red-50 rounded-lg p-2">
                    <p className="text-xs text-gray-500">Absent</p>
                    <p className="text-lg font-bold text-red-600">{totalDays - presentDays}</p>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Print action is in the ReportActions component above */}
        </div>
      </div>
    </div>
  );
}
