/**
 * MSG91 SMS wrapper for Indian DLT-compliant messaging.
 *
 * IMPORTANT: All SMS in India require DLT-registered template IDs.
 * Never send free-form SMS — it will be blocked by telecom regulators.
 * Register templates at: https://msgindiaapp.com/dlt
 */

interface SMSPayload {
  /** Indian phone numbers — should include country code (91) */
  to: string[];
  /** DLT-registered template ID */
  templateId: string;
  /** Variables to inject into the template (order matters) */
  variables: string[];
}

interface SMSResult {
  success: boolean;
  requestId?: string;
  error?: string;
}

function formatPhone(phone: string): string {
  // Strip leading + or 0, ensure 91 prefix for Indian numbers
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export async function sendSMS(payload: SMSPayload): Promise<SMSResult> {
  const authKey = process.env.MSG91_AUTH_KEY;
  const senderId = process.env.MSG91_SENDER_ID;

  if (!authKey || !senderId) {
    console.warn("[SMS] MSG91 credentials not configured — skipping SMS");
    return { success: false, error: "SMS not configured" };
  }

  const formattedNumbers = payload.to.map(formatPhone).filter(Boolean);
  if (formattedNumbers.length === 0) {
    return { success: false, error: "No valid phone numbers" };
  }

  try {
    const body = {
      template_id: payload.templateId,
      sender: senderId,
      short_url: "0",
      mobiles: formattedNumbers.join(","),
      // Variables injected into template placeholders in order
      ...payload.variables.reduce<Record<string, string>>((acc, val, i) => {
        acc[`VAR${i + 1}`] = val;
        return acc;
      }, {}),
    };

    const res = await fetch("https://api.msg91.com/api/v5/flow/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: authKey,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json() as { type: string; request_id?: string; message?: string };

    if (data.type === "success") {
      return { success: true, requestId: data.request_id };
    }

    return { success: false, error: data.message ?? "Unknown error" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[SMS] Error:", message);
    return { success: false, error: message };
  }
}

// ─── Typed SMS helpers using registered templates ────────────────────────────

export async function sendAttendanceAbsentSMS(params: {
  parentPhone: string;
  studentName: string;
  date: string;
  schoolPhone: string;
}) {
  return sendSMS({
    to: [params.parentPhone],
    templateId: process.env.MSG91_TEMPLATE_ATTENDANCE_ABSENT!,
    variables: [params.studentName, params.date, params.schoolPhone],
  });
}

export async function sendFeeDueSMS(params: {
  parentPhone: string;
  studentName: string;
  amount: string;
  dueDate: string;
  schoolName: string;
}) {
  return sendSMS({
    to: [params.parentPhone],
    templateId: process.env.MSG91_TEMPLATE_FEE_DUE!,
    variables: [params.studentName, params.amount, params.dueDate, params.schoolName],
  });
}

export async function sendCredentialsSMS(params: {
  phone: string;
  name: string;
  uniqueId: string;
  password: string;
  schoolName: string;
}) {
  return sendSMS({
    to: [params.phone],
    templateId: process.env.MSG91_TEMPLATE_CREDENTIALS!,
    variables: [params.name, params.uniqueId, params.password, params.schoolName],
  });
}

export async function sendSubstituteClassSMS(params: {
  professorPhone: string;
  professorName: string;
  className: string;
  subject: string;
  time: string;
  date: string;
}) {
  return sendSMS({
    to: [params.professorPhone],
    templateId: process.env.MSG91_TEMPLATE_SUBSTITUTE_CLASS!,
    variables: [
      params.professorName,
      params.className,
      params.subject,
      params.time,
      params.date,
    ],
  });
}

export async function sendLeaveStatusSMS(params: {
  phone: string;
  name: string;
  status: "APPROVED" | "REJECTED";
  fromDate: string;
  toDate: string;
}) {
  return sendSMS({
    to: [params.phone],
    templateId: process.env.MSG91_TEMPLATE_LEAVE_STATUS!,
    variables: [params.name, params.status, params.fromDate, params.toDate],
  });
}
