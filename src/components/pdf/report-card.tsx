// Report Card PDF Component — server-side only, never import in a client component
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

// ─── TYPES ───────────────────────────────────────────────────────────────────

export interface ReportCardSubjectRow {
  subjectName: string;
  maxMarks: number;
  /** marksObtained keyed by exam name, e.g. { "Unit Test 1": 42, "Mid Term": 78 } */
  marksByExam: Record<string, number | null>;
  total: number;
  percentage: number;
  grade: string;
}

export interface ReportCardExamColumn {
  examName: string;
  maxMarks: number;
}

export interface AttendanceSummary {
  totalDays: number;
  present: number;
  absent: number;
  percentage: number;
}

export interface ReportCardData {
  // School
  schoolName: string;
  schoolAddress?: string;
  schoolPhone?: string;
  schoolEmail?: string;

  // Student
  studentName: string;
  admissionNumber: string;
  uniqueId: string;
  className: string;
  sectionName: string;
  rollNumber: string | null;
  dateOfBirth: string;

  // Academic
  academicYear: string;
  examColumns: ReportCardExamColumn[];
  subjects: ReportCardSubjectRow[];

  // Aggregates
  grandTotal: number;
  grandMaxTotal: number;
  overallPercentage: number;
  overallGrade: string;
  result: string; // "PASS" or "FAIL"

  // Attendance
  attendance: AttendanceSummary | null;

  // Remarks
  remarks?: string;
}

// ─── STYLES ──────────────────────────────────────────────────────────────────

const BLUE = "#1e3a5f";
const LIGHT_BLUE = "#eef3f9";
const BORDER = "#c0c8d4";
const GRAY = "#6b7280";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    paddingTop: 30,
    paddingBottom: 40,
    paddingHorizontal: 35,
    backgroundColor: "#ffffff",
  },

  // Header
  header: {
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: BLUE,
    paddingBottom: 10,
    marginBottom: 14,
  },
  schoolName: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: BLUE,
    marginBottom: 3,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  schoolSub: {
    fontSize: 8,
    color: GRAY,
    marginBottom: 1,
  },
  reportTitle: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: BLUE,
    marginTop: 8,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  academicYear: {
    fontSize: 9,
    color: GRAY,
    marginTop: 2,
  },

  // Student info box
  studentBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 3,
    padding: 8,
    marginBottom: 14,
    backgroundColor: LIGHT_BLUE,
  },
  studentField: {
    width: "33.33%",
    marginBottom: 5,
  },
  fieldLabel: {
    fontSize: 7,
    color: GRAY,
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 1,
  },
  fieldValue: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },

  // Marks table
  table: {
    borderWidth: 1,
    borderColor: BORDER,
    marginBottom: 14,
  },
  tableHeaderRow: {
    flexDirection: "row",
    backgroundColor: BLUE,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  tableHeaderText: {
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
    textAlign: "center",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderTopWidth: 0.5,
    borderTopColor: BORDER,
  },
  tableRowAlt: {
    backgroundColor: "#f8fafc",
  },
  tableCell: {
    fontSize: 8.5,
    color: "#1f2937",
    textAlign: "center",
  },
  tableCellBold: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#1f2937",
    textAlign: "center",
  },

  // Total / result row
  totalRow: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderTopWidth: 1.5,
    borderTopColor: BLUE,
    backgroundColor: LIGHT_BLUE,
  },

  // Result banner
  resultBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 3,
    backgroundColor: LIGHT_BLUE,
  },
  resultField: {
    alignItems: "center",
  },
  resultLabel: {
    fontSize: 7,
    color: GRAY,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  resultValue: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: BLUE,
  },

  // Attendance
  attendanceBox: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 3,
    padding: 8,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: BLUE,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  attendanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  attendanceField: {
    alignItems: "center",
    width: "25%",
  },

  // Remarks
  remarksBox: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 3,
    padding: 8,
    marginBottom: 20,
  },
  remarksText: {
    fontSize: 9,
    color: "#374151",
    lineHeight: 1.4,
  },

  // Signatures
  signatureRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 30,
    marginBottom: 16,
  },
  signatureBlock: {
    width: "30%",
    alignItems: "center",
  },
  signatureLine: {
    width: "100%",
    borderTopWidth: 1,
    borderTopColor: "#374151",
    marginBottom: 4,
  },
  signatureLabel: {
    fontSize: 8,
    color: GRAY,
    textAlign: "center",
  },

  // Footer
  footer: {
    position: "absolute",
    bottom: 20,
    left: 35,
    right: 35,
    alignItems: "center",
  },
  footerText: {
    fontSize: 7,
    color: "#9ca3af",
    textAlign: "center",
  },
});

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export function ReportCardDocument(props: ReportCardData) {
  const {
    schoolName,
    schoolAddress,
    schoolPhone,
    schoolEmail,
    studentName,
    admissionNumber,
    uniqueId,
    className,
    sectionName,
    rollNumber,
    dateOfBirth,
    academicYear,
    examColumns,
    subjects,
    grandTotal,
    grandMaxTotal,
    overallPercentage,
    overallGrade,
    result,
    attendance,
    remarks,
  } = props;

  // Column widths: Subject | (one per exam) | Total | Grade
  // Subject takes 20%, Grade 10%, Total 10%, rest split among exams
  const examCount = examColumns.length;
  const subjectColWidth = "20%";
  const totalColWidth = "10%";
  const gradeColWidth = "10%";
  // Remaining 60% divided among exam columns
  const examColWidth = examCount > 0 ? `${60 / examCount}%` : "15%";

  return (
    <Document
      title={`Report Card - ${studentName}`}
      author={schoolName}
      subject="Student Report Card"
    >
      <Page size="A4" style={styles.page}>
        {/* ── Header ────────────────────────────────── */}
        <View style={styles.header}>
          <Text style={styles.schoolName}>{schoolName}</Text>
          {schoolAddress && <Text style={styles.schoolSub}>{schoolAddress}</Text>}
          {(schoolPhone || schoolEmail) && (
            <Text style={styles.schoolSub}>
              {[schoolPhone, schoolEmail].filter(Boolean).join(" | ")}
            </Text>
          )}
          <Text style={styles.reportTitle}>Report Card</Text>
          <Text style={styles.academicYear}>Academic Year: {academicYear}</Text>
        </View>

        {/* ── Student Info ──────────────────────────── */}
        <View style={styles.studentBox}>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Student Name</Text>
            <Text style={styles.fieldValue}>{studentName}</Text>
          </View>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Admission No.</Text>
            <Text style={styles.fieldValue}>{admissionNumber}</Text>
          </View>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Unique ID</Text>
            <Text style={styles.fieldValue}>{uniqueId}</Text>
          </View>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Class - Section</Text>
            <Text style={styles.fieldValue}>
              {className} - {sectionName}
            </Text>
          </View>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Roll Number</Text>
            <Text style={styles.fieldValue}>{rollNumber ?? "—"}</Text>
          </View>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Date of Birth</Text>
            <Text style={styles.fieldValue}>{dateOfBirth}</Text>
          </View>
        </View>

        {/* ── Marks Table ───────────────────────────── */}
        <Text style={styles.sectionTitle}>Academic Performance</Text>
        <View style={styles.table}>
          {/* Table header */}
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.tableHeaderText, { width: subjectColWidth, textAlign: "left" }]}>
              Subject
            </Text>
            {examColumns.map((exam) => (
              <Text
                key={exam.examName}
                style={[styles.tableHeaderText, { width: examColWidth }]}
              >
                {exam.examName}
                {"\n"}({exam.maxMarks})
              </Text>
            ))}
            <Text style={[styles.tableHeaderText, { width: totalColWidth }]}>Total</Text>
            <Text style={[styles.tableHeaderText, { width: gradeColWidth }]}>Grade</Text>
          </View>

          {/* Subject rows */}
          {subjects.map((subj, idx) => (
            <View
              key={subj.subjectName}
              style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}
            >
              <Text
                style={[
                  styles.tableCell,
                  { width: subjectColWidth, textAlign: "left", fontFamily: "Helvetica-Bold" },
                ]}
              >
                {subj.subjectName}
              </Text>
              {examColumns.map((exam) => {
                const marks = subj.marksByExam[exam.examName];
                return (
                  <Text
                    key={exam.examName}
                    style={[styles.tableCell, { width: examColWidth }]}
                  >
                    {marks !== null && marks !== undefined ? String(marks) : "—"}
                  </Text>
                );
              })}
              <Text style={[styles.tableCellBold, { width: totalColWidth }]}>
                {subj.total}
              </Text>
              <Text
                style={[
                  styles.tableCellBold,
                  {
                    width: gradeColWidth,
                    color: subj.grade === "E" ? "#dc2626" : BLUE,
                  },
                ]}
              >
                {subj.grade}
              </Text>
            </View>
          ))}

          {/* Grand total row */}
          <View style={styles.totalRow}>
            <Text
              style={[
                styles.tableCellBold,
                { width: subjectColWidth, textAlign: "left", fontSize: 9 },
              ]}
            >
              Grand Total
            </Text>
            {examColumns.map((exam) => (
              <Text key={exam.examName} style={[styles.tableCell, { width: examColWidth }]}>
                {""}
              </Text>
            ))}
            <Text style={[styles.tableCellBold, { width: totalColWidth, fontSize: 9 }]}>
              {grandTotal}/{grandMaxTotal}
            </Text>
            <Text style={[styles.tableCellBold, { width: gradeColWidth, fontSize: 9 }]}>
              {""}
            </Text>
          </View>
        </View>

        {/* ── Result Banner ─────────────────────────── */}
        <View style={styles.resultBanner}>
          <View style={styles.resultField}>
            <Text style={styles.resultLabel}>Total Marks</Text>
            <Text style={styles.resultValue}>
              {grandTotal} / {grandMaxTotal}
            </Text>
          </View>
          <View style={styles.resultField}>
            <Text style={styles.resultLabel}>Percentage</Text>
            <Text style={styles.resultValue}>{overallPercentage.toFixed(2)}%</Text>
          </View>
          <View style={styles.resultField}>
            <Text style={styles.resultLabel}>Grade</Text>
            <Text style={styles.resultValue}>{overallGrade}</Text>
          </View>
          <View style={styles.resultField}>
            <Text style={styles.resultLabel}>Result</Text>
            <Text
              style={[
                styles.resultValue,
                { color: result === "PASS" ? "#16a34a" : "#dc2626" },
              ]}
            >
              {result}
            </Text>
          </View>
        </View>

        {/* ── Attendance ────────────────────────────── */}
        {attendance && (
          <View style={styles.attendanceBox}>
            <Text style={styles.sectionTitle}>Attendance Summary</Text>
            <View style={styles.attendanceRow}>
              <View style={styles.attendanceField}>
                <Text style={styles.fieldLabel}>Total Days</Text>
                <Text style={styles.fieldValue}>{attendance.totalDays}</Text>
              </View>
              <View style={styles.attendanceField}>
                <Text style={styles.fieldLabel}>Present</Text>
                <Text style={[styles.fieldValue, { color: "#16a34a" }]}>
                  {attendance.present}
                </Text>
              </View>
              <View style={styles.attendanceField}>
                <Text style={styles.fieldLabel}>Absent</Text>
                <Text style={[styles.fieldValue, { color: "#dc2626" }]}>
                  {attendance.absent}
                </Text>
              </View>
              <View style={styles.attendanceField}>
                <Text style={styles.fieldLabel}>Percentage</Text>
                <Text style={styles.fieldValue}>{attendance.percentage.toFixed(1)}%</Text>
              </View>
            </View>
          </View>
        )}

        {/* ── Remarks ───────────────────────────────── */}
        <View style={styles.remarksBox}>
          <Text style={styles.sectionTitle}>Remarks</Text>
          <Text style={styles.remarksText}>{remarks || "—"}</Text>
        </View>

        {/* ── Signatures ────────────────────────────── */}
        <View style={styles.signatureRow}>
          <View style={styles.signatureBlock}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>Class Teacher</Text>
          </View>
          <View style={styles.signatureBlock}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>Principal</Text>
          </View>
          <View style={styles.signatureBlock}>
            <View style={styles.signatureLine} />
            <Text style={styles.signatureLabel}>Parent / Guardian</Text>
          </View>
        </View>

        {/* ── Footer ────────────────────────────────── */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            This is a computer-generated report card and does not require a physical signature.
          </Text>
        </View>
      </Page>
    </Document>
  );
}
