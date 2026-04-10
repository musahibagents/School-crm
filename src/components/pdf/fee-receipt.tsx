// Fee Receipt PDF Component — server-side only, never import in a client component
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
  receiptTitle: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
    marginTop: 10,
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  // Meta row
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  metaBox: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 4,
    padding: 8,
    width: "48%",
  },
  metaLabel: {
    fontSize: 8,
    color: "#9ca3af",
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  metaValue: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  // Table
  table: {
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 4,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#1e40af",
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  tableHeaderText: {
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  tableRowAlt: {
    backgroundColor: "#f9fafb",
  },
  col1: { width: "40%" },
  col2: { width: "20%", textAlign: "right" },
  col3: { width: "20%", textAlign: "right" },
  col4: { width: "20%", textAlign: "right" },
  // Total row
  totalRow: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderTopWidth: 2,
    borderTopColor: "#1e40af",
    backgroundColor: "#eff6ff",
  },
  totalLabel: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#1e40af",
    width: "80%",
  },
  totalValue: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#1e40af",
    width: "20%",
    textAlign: "right",
  },
  // Student section
  sectionTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#374151",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 4,
  },
  studentBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 16,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 4,
    padding: 10,
  },
  studentField: {
    width: "50%",
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 8,
    color: "#9ca3af",
    marginBottom: 1,
  },
  fieldValue: {
    fontSize: 10,
    color: "#111827",
    fontFamily: "Helvetica-Bold",
  },
  // Payment info
  paymentBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 20,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 4,
    padding: 10,
  },
  paymentField: {
    width: "33%",
    marginBottom: 4,
  },
  paidBadge: {
    backgroundColor: "#16a34a",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  paidBadgeText: {
    color: "#ffffff",
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  // Footer
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    paddingTop: 16,
    marginTop: "auto",
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  footerLeft: {
    width: "55%",
  },
  footerText: {
    fontSize: 8,
    color: "#6b7280",
    marginBottom: 3,
  },
  footerRight: {
    width: "40%",
    alignItems: "center",
  },
  stampBox: {
    width: 100,
    height: 60,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderStyle: "dashed",
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  stampText: {
    fontSize: 8,
    color: "#9ca3af",
    textAlign: "center",
  },
  signatureLabel: {
    fontSize: 8,
    color: "#6b7280",
    textAlign: "center",
  },
  watermark: {
    position: "absolute",
    top: "40%",
    left: "10%",
    fontSize: 72,
    color: "#f3f4f6",
    fontFamily: "Helvetica-Bold",
    transform: "rotate(-30deg)",
    opacity: 0.3,
  },
});

interface FeeReceiptProps {
  schoolName: string;
  schoolAddress?: string;
  schoolPhone?: string;
  schoolEmail?: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  receiptNumber: string;
  feeType: string;
  amount: number;
  lateFine?: number;
  discount?: number;
  totalAmount: number;
  paidDate: string;
  paymentMode: string;
  transactionId?: string;
  academicYear?: string;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

export function FeeReceiptDocument({
  schoolName,
  schoolAddress,
  schoolPhone,
  schoolEmail,
  studentName,
  admissionNumber,
  className,
  receiptNumber,
  feeType,
  amount,
  lateFine = 0,
  discount = 0,
  totalAmount,
  paidDate,
  paymentMode,
  transactionId,
  academicYear,
}: FeeReceiptProps) {
  const formatFeeType = (ft: string) =>
    ft.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Document
      title={`Fee Receipt - ${receiptNumber}`}
      author={schoolName}
      subject="Fee Payment Receipt"
    >
      <Page size="A4" style={styles.page}>
        {/* Watermark */}
        <Text style={styles.watermark}>PAID</Text>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.schoolName}>{schoolName}</Text>
          {schoolAddress && (
            <Text style={styles.schoolSubtitle}>{schoolAddress}</Text>
          )}
          {(schoolPhone || schoolEmail) && (
            <Text style={styles.schoolSubtitle}>
              {[schoolPhone, schoolEmail].filter(Boolean).join(" | ")}
            </Text>
          )}
          <Text style={styles.receiptTitle}>Fee Payment Receipt</Text>
        </View>

        {/* Receipt meta */}
        <View style={styles.metaRow}>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Receipt Number</Text>
            <Text style={styles.metaValue}>{receiptNumber}</Text>
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaLabel}>Payment Date</Text>
            <Text style={styles.metaValue}>{paidDate}</Text>
          </View>
        </View>

        {academicYear && (
          <View style={[styles.metaRow, { marginBottom: 8 }]}>
            <View style={[styles.metaBox, { width: "100%" }]}>
              <Text style={styles.metaLabel}>Academic Year</Text>
              <Text style={styles.metaValue}>{academicYear}</Text>
            </View>
          </View>
        )}

        {/* Student info */}
        <Text style={styles.sectionTitle}>Student Details</Text>
        <View style={styles.studentBox}>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Student Name</Text>
            <Text style={styles.fieldValue}>{studentName}</Text>
          </View>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Admission Number</Text>
            <Text style={styles.fieldValue}>{admissionNumber}</Text>
          </View>
          <View style={styles.studentField}>
            <Text style={styles.fieldLabel}>Class / Section</Text>
            <Text style={styles.fieldValue}>{className}</Text>
          </View>
        </View>

        {/* Payment status badge */}
        <View style={styles.paidBadge}>
          <Text style={styles.paidBadgeText}>Payment Received</Text>
        </View>

        {/* Fee breakdown table */}
        <Text style={styles.sectionTitle}>Fee Details</Text>
        <View style={styles.table}>
          {/* Table header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.col1]}>Description</Text>
            <Text style={[styles.tableHeaderText, styles.col2]}>Amount</Text>
            <Text style={[styles.tableHeaderText, styles.col3]}>Adj./Fine</Text>
            <Text style={[styles.tableHeaderText, styles.col4]}>Net</Text>
          </View>

          {/* Fee row */}
          <View style={styles.tableRow}>
            <Text style={[{ fontSize: 10, color: "#374151" }, styles.col1]}>
              {formatFeeType(feeType)}
            </Text>
            <Text style={[{ fontSize: 10, color: "#374151" }, styles.col2]}>
              {formatCurrency(amount)}
            </Text>
            <Text style={[{ fontSize: 10, color: "#374151" }, styles.col3]}>
              {lateFine > 0
                ? `+${formatCurrency(lateFine)}`
                : discount > 0
                ? `-${formatCurrency(discount)}`
                : "—"}
            </Text>
            <Text style={[{ fontSize: 10, color: "#374151" }, styles.col4]}>
              {formatCurrency(totalAmount)}
            </Text>
          </View>

          {/* Total row */}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Amount Paid</Text>
            <Text style={styles.totalValue}>{formatCurrency(totalAmount)}</Text>
          </View>
        </View>

        {/* Payment info */}
        <Text style={styles.sectionTitle}>Payment Information</Text>
        <View style={styles.paymentBox}>
          <View style={styles.paymentField}>
            <Text style={styles.fieldLabel}>Payment Mode</Text>
            <Text style={styles.fieldValue}>{paymentMode}</Text>
          </View>
          {transactionId && (
            <View style={styles.paymentField}>
              <Text style={styles.fieldLabel}>Transaction ID</Text>
              <Text style={styles.fieldValue}>{transactionId}</Text>
            </View>
          )}
          <View style={styles.paymentField}>
            <Text style={styles.fieldLabel}>Status</Text>
            <Text style={[styles.fieldValue, { color: "#16a34a" }]}>PAID</Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerRow}>
            <View style={styles.footerLeft}>
              <Text style={styles.footerText}>
                This is a computer-generated receipt and does not require a
                physical signature.
              </Text>
              <Text style={styles.footerText}>
                For queries, please contact the school accounts office.
              </Text>
              <Text style={[styles.footerText, { marginTop: 8, fontFamily: "Helvetica-Bold" }]}>
                Received with thanks.
              </Text>
              <Text style={[styles.footerText, { marginTop: 4 }]}>
                {schoolName}
              </Text>
            </View>
            <View style={styles.footerRight}>
              <View style={styles.stampBox}>
                <Text style={styles.stampText}>School{"\n"}Stamp</Text>
              </View>
              <Text style={styles.signatureLabel}>Authorised Signatory</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}
