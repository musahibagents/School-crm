import { requireRole } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";

interface Props {
  params: { schoolCode: string };
  searchParams: { year?: string };
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const STATUS_CONFIG = {
  PENDING: { label: "Pending Approval", className: "bg-amber-100 text-amber-700" },
  PROCESSED: { label: "Processed", className: "bg-blue-100 text-blue-700" },
  PAID: { label: "Paid", className: "bg-green-100 text-green-700" },
  HOLD: { label: "On Hold", className: "bg-red-100 text-red-700" },
} as const;

function formatCurrency(amount: number | string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export default async function SalaryPage({ params, searchParams }: Props) {
  const session = await requireRole(["PROFESSOR", "SUPPORT_STAFF"]);
  const { tenantId, id: userId } = session.user;

  if (!tenantId) redirect("/login");

  const currentYear = new Date().getFullYear();
  const selectedYear = parseInt(searchParams.year ?? String(currentYear), 10);

  // Data isolation: get staffProfile for this user only
  const staffProfile = await prisma.staffProfile.findFirst({
    where: { userId },
    select: {
      id: true,
      designation: true,
      employeeCode: true,
      baseSalary: true,
    },
  });

  if (!staffProfile) {
    return (
      <div className="p-6">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-amber-700">
          <h2 className="font-semibold">Staff Profile Not Found</h2>
          <p className="text-sm mt-1">
            Your staff profile has not been set up yet. Please contact the administrator.
          </p>
        </div>
      </div>
    );
  }

  const slips = await prisma.salarySlip.findMany({
    where: {
      staffProfileId: staffProfile.id,
      tenantId,
      year: selectedYear,
    },
    orderBy: { month: "desc" },
  });

  // Year range for selector: joining year up to current year
  const yearRange: number[] = [];
  for (let y = currentYear; y >= currentYear - 5; y--) {
    yearRange.push(y);
  }

  const totalPaid = slips
    .filter((s) => s.status === "PAID")
    .reduce((sum, s) => sum + Number(s.netSalary), 0);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Salary Slips</h1>
          <p className="text-gray-500 text-sm mt-1">
            {staffProfile.designation} &middot; ID: {staffProfile.employeeCode}
          </p>
        </div>

        {/* Year Selector */}
        <form method="GET">
          <select
            name="year"
            defaultValue={selectedYear}
            onChange={(e) => {
              // This is a server component; use a link-based approach in practice.
              // The form submits on change via the submit button below.
            }}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {yearRange.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="ml-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            View
          </button>
        </form>
      </div>

      {/* Summary Cards */}
      {slips.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-blue-50 rounded-xl p-4">
            <p className="text-xs font-medium text-blue-500 uppercase tracking-wide">
              Slips This Year
            </p>
            <p className="text-2xl font-bold text-blue-700 mt-1">{slips.length}</p>
          </div>
          <div className="bg-green-50 rounded-xl p-4">
            <p className="text-xs font-medium text-green-500 uppercase tracking-wide">
              Total Paid
            </p>
            <p className="text-2xl font-bold text-green-700 mt-1">
              {formatCurrency(totalPaid)}
            </p>
          </div>
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              Base Salary
            </p>
            <p className="text-2xl font-bold text-gray-700 mt-1">
              {formatCurrency(Number(staffProfile.baseSalary))}
            </p>
          </div>
        </div>
      )}

      {/* Salary Slips Table */}
      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        {slips.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-400 text-sm">
              No salary slips found for {selectedYear}.
            </p>
            <p className="text-gray-300 text-xs mt-1">
              Slips are generated by the administration each month after payroll processing.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b text-left text-gray-500 text-xs uppercase tracking-wide">
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3 text-center">Working Days</th>
                <th className="px-4 py-3 text-center">Present</th>
                <th className="px-4 py-3 text-center">Absent</th>
                <th className="px-4 py-3 text-right">Basic Salary</th>
                <th className="px-4 py-3 text-right">Deductions</th>
                <th className="px-4 py-3 text-right">Net Salary</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {slips.map((slip) => {
                const statusCfg = STATUS_CONFIG[slip.status] ?? STATUS_CONFIG.PENDING;
                const totalDeductions = Object.values(
                  (slip.deductions as Record<string, number>) ?? {}
                ).reduce((s, v) => s + Number(v), 0);

                const canDownload = slip.status === "PAID" || slip.status === "PROCESSED";

                return (
                  <tr key={slip.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {MONTH_NAMES[slip.month - 1]} {slip.year}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-600">{slip.workingDays}</td>
                    <td className="px-4 py-3 text-center text-green-600 font-medium">
                      {slip.presentDays}
                    </td>
                    <td className="px-4 py-3 text-center text-red-500">{slip.absentDays}</td>
                    <td className="px-4 py-3 text-right text-gray-700">
                      {formatCurrency(Number(slip.baseSalary))}
                    </td>
                    <td className="px-4 py-3 text-right text-red-600">
                      {totalDeductions > 0 ? `-${formatCurrency(totalDeductions)}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-foreground">
                      {formatCurrency(Number(slip.netSalary))}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${statusCfg.className}`}
                      >
                        {statusCfg.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {canDownload ? (
                        <a
                          href={`/api/v1/salary/${slip.id}/download`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                        >
                          Download PDF
                        </a>
                      ) : (
                        <span
                          title="Slip must be approved before download"
                          className="text-gray-300 text-xs cursor-not-allowed"
                        >
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-xs text-gray-400 text-center">
        Salary slips are generated by the administration. PENDING slips are viewable but not
        downloadable until approved.
      </p>
    </div>
  );
}
