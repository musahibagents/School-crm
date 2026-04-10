// Salary Slip PDF Component — server-side only, never import in a client component
// Uses @react-pdf/renderer

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";

Font.registerHyphenationCallback((word) => [word]);

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 10,
    paddingTop: 40,
    paddingBottom: 60,
    paddingHorizontal: 50,
    backgroundColor: "#ffffff",
  },
  // Header
  header: {
    borderBottomWidth: 2,
    borderBottomColor: "#1e40af",
    paddingBottom: 12,
    marginBottom: 20,
    alignItems: "center",
  },
  schoolName: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    color: "#1e40af",
    marginBottom: 4,
  },
  schoolSubtitle: {
    fontSize: 9,
    color: "#6b7280",
    marginBottom: 2,
  },
  slipTitle: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
    marginTop: 10,
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  slipPeriod: {
    fontSize: 10,
    color: "#6b7280",
  },
  // Employee details block
  employeeBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 4,
    padding: 10,
    marginBottom: 16,
  },
  employeeField: {
    width: "33%",
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 8,
    color: "#9ca3af",
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  fieldValue: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  // Attendance summary
  attendanceRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  attendanceBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 4,
    padding: 8,
    alignItems: "center",
  },
  attendanceValue: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: "#1e40af",
  },
  attendanceLabel: {
    fontSize: 8,
    color: "#6b7280",
    marginTop: 2,
  },
  // Section titles
  sectionTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#374151",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 4,
  },
  // Tables
  table: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 4,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#1e40af",
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  tableHeaderTextLeft: {
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    width: "70%",
  },
  tableHeaderTextRight: {
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    width: "30%",
    textAlign: "right",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  tableRowAlt: {
    backgroundColor: "#f9fafb",
  },
  cellLeft: {
    width: "70%",
    fontSize: 10,
    color: "#374151",
  },
  cellRight: {
    width: "30%",
    fontSize: 10,
    color: "#374151",
    textAlign: "right",
  },
  subTotalRow: {
    flexDirection: "row",
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: "#d1d5db",
    backgroundColor: "#f3f4f6",
  },
  subTotalLabel: {
    width: "70%",
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#374151",
  },
  subTotalValue: {
    width: "30%",
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#374151",
    textAlign: "right",
  },
  // Net salary
  netSalaryBox: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#1e40af",
    borderRadius: 4,
    marginBottom: 20,
    alignItems: "center",
    justifyContent: "space-between",
  },
  netSalaryLabel: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: "#ffffff",
  },
  netSalaryValue: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#ffffff",
  },
  // Footer
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 12,
    marginTop: "auto",
  },
  footerText: {
    fontSize: 8,
    color: "#6b7280",
    textAlign: "center",
    marginBottom: 3,
  },
});

export interface SalarySlipProps {
  staffName: string;
  employeeCode: string;
  designation: string;
  month: string;
  year: number;
  workingDays: number;
  presentDays: number;
  absentDays: number;
  basicSalary: number;
  allowances: Record<string, number>;
  deductions: Record<string, number>;
  grossSalary: number;
  netSalary: number;
  schoolName: string;
  schoolAddress?: string;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function SalarySlipDocument({
  staffName,
  employeeCode,
  designation,
  month,
  year,
  workingDays,
  presentDays,
  absentDays,
  basicSalary,
  allowances,
  deductions,
  grossSalary,
  netSalary,
  schoolName,
  schoolAddress,
}: SalarySlipProps) {
  const allowanceEntries = Object.entries(allowances);
  const deductionEntries = Object.entries(deductions);

  const totalAllowances = allowanceEntries.reduce((s, [, v]) => s + v, 0);
  const totalDeductions = deductionEntries.reduce((s, [, v]) => s + v, 0);

  return (
    <Document
      title={`Salary Slip - ${staffName} - ${month} ${year}`}
      author={schoolName}
      subject="Salary Slip"
    >
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.schoolName}>{schoolName}</Text>
          {schoolAddress ? (
            <Text style={styles.schoolSubtitle}>{schoolAddress}</Text>
          ) : null}
          <Text style={styles.slipTitle}>Salary Slip</Text>
          <Text style={styles.slipPeriod}>
            {month} {year}
          </Text>
        </View>

        {/* Employee Details */}
        <Text style={styles.sectionTitle}>Employee Details</Text>
        <View style={styles.employeeBox}>
          <View style={styles.employeeField}>
            <Text style={styles.fieldLabel}>Employee Name</Text>
            <Text style={styles.fieldValue}>{staffName}</Text>
          </View>
          <View style={styles.employeeField}>
            <Text style={styles.fieldLabel}>Employee ID</Text>
            <Text style={styles.fieldValue}>{employeeCode}</Text>
          </View>
          <View style={styles.employeeField}>
            <Text style={styles.fieldLabel}>Designation</Text>
            <Text style={styles.fieldValue}>{designation}</Text>
          </View>
          <View style={styles.employeeField}>
            <Text style={styles.fieldLabel}>Pay Period</Text>
            <Text style={styles.fieldValue}>
              {month} {year}
            </Text>
          </View>
        </View>

        {/* Attendance Summary */}
        <Text style={styles.sectionTitle}>Attendance Summary</Text>
        <View style={styles.attendanceRow}>
          <View style={styles.attendanceBox}>
            <Text style={styles.attendanceValue}>{workingDays}</Text>
            <Text style={styles.attendanceLabel}>Working Days</Text>
          </View>
          <View style={styles.attendanceBox}>
            <Text style={[styles.attendanceValue, { color: "#16a34a" }]}>
              {presentDays}
            </Text>
            <Text style={styles.attendanceLabel}>Days Present</Text>
          </View>
          <View style={styles.attendanceBox}>
            <Text style={[styles.attendanceValue, { color: "#dc2626" }]}>
              {absentDays}
            </Text>
            <Text style={styles.attendanceLabel}>Days Absent</Text>
          </View>
        </View>

        {/* Earnings Table */}
        <Text style={styles.sectionTitle}>Earnings</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.tableHeaderTextLeft}>Description</Text>
            <Text style={styles.tableHeaderTextRight}>Amount (INR)</Text>
          </View>

          {/* Basic salary */}
          <View style={styles.tableRow}>
            <Text style={styles.cellLeft}>Basic Salary</Text>
            <Text style={styles.cellRight}>{formatCurrency(basicSalary)}</Text>
          </View>

          {/* Allowances */}
          {allowanceEntries.map(([key, value], idx) => (
            <View
              key={key}
              style={[styles.tableRow, idx % 2 === 0 ? styles.tableRowAlt : {}]}
            >
              <Text style={styles.cellLeft}>{formatLabel(key)}</Text>
              <Text style={styles.cellRight}>{formatCurrency(value)}</Text>
            </View>
          ))}

          {/* Gross subtotal */}
          <View style={styles.subTotalRow}>
            <Text style={styles.subTotalLabel}>Gross Earnings</Text>
            <Text style={styles.subTotalValue}>{formatCurrency(grossSalary)}</Text>
          </View>
        </View>

        {/* Deductions Table */}
        <Text style={styles.sectionTitle}>Deductions</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.tableHeaderTextLeft}>Description</Text>
            <Text style={styles.tableHeaderTextRight}>Amount (INR)</Text>
          </View>

          {deductionEntries.length === 0 ? (
            <View style={styles.tableRow}>
              <Text style={[styles.cellLeft, { color: "#9ca3af" }]}>
                No deductions
              </Text>
              <Text style={styles.cellRight}>—</Text>
            </View>
          ) : (
            deductionEntries.map(([key, value], idx) => (
              <View
                key={key}
                style={[styles.tableRow, idx % 2 === 0 ? styles.tableRowAlt : {}]}
              >
                <Text style={styles.cellLeft}>{formatLabel(key)}</Text>
                <Text style={[styles.cellRight, { color: "#dc2626" }]}>
                  -{formatCurrency(value)}
                </Text>
              </View>
            ))
          )}

          <View style={styles.subTotalRow}>
            <Text style={styles.subTotalLabel}>Total Deductions</Text>
            <Text style={[styles.subTotalValue, { color: "#dc2626" }]}>
              -{formatCurrency(totalDeductions)}
            </Text>
          </View>
        </View>

        {/* Net Salary */}
        <View style={styles.netSalaryBox}>
          <Text style={styles.netSalaryLabel}>Net Salary Payable</Text>
          <Text style={styles.netSalaryValue}>{formatCurrency(netSalary)}</Text>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            This is a computer-generated salary slip and does not require a
            physical signature.
          </Text>
          <Text style={styles.footerText}>
            For queries, please contact the HR / Accounts department.
          </Text>
          <Text style={styles.footerText}>
            {schoolName} | {month} {year}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
