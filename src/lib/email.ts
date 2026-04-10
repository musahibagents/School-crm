import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY || "re_placeholder");
const FROM = process.env.RESEND_FROM_EMAIL ?? "noreply@schoolcrm.in";

interface EmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

export async function sendEmail(params: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}): Promise<EmailResult> {
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });

    if (error) return { success: false, error: error.message };
    return { success: true, id: data?.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[Email] Error:", message);
    return { success: false, error: message };
  }
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
  uniqueId: string;
  schoolName: string;
  loginUrl: string;
}) {
  return sendEmail({
    to: params.to,
    subject: `Welcome to ${params.schoolName} — Your Login Credentials`,
    html: `
      <h2>Welcome, ${params.name}!</h2>
      <p>You have been registered on the ${params.schoolName} school portal.</p>
      <p><strong>Your Login ID:</strong> ${params.uniqueId}</p>
      <p><strong>Default Password:</strong> Your date of birth (DDMMYYYY format)</p>
      <p>Please login at: <a href="${params.loginUrl}">${params.loginUrl}</a></p>
      <p>You will be asked to change your password on first login.</p>
    `,
  });
}

export async function sendLeaveApprovalEmail(params: {
  to: string;
  name: string;
  status: "APPROVED" | "REJECTED";
  fromDate: string;
  toDate: string;
  remarks?: string;
}) {
  const statusText = params.status === "APPROVED" ? "approved" : "rejected";
  return sendEmail({
    to: params.to,
    subject: `Leave Application ${statusText}`,
    html: `
      <p>Dear ${params.name},</p>
      <p>Your leave application from <strong>${params.fromDate}</strong> to <strong>${params.toDate}</strong>
      has been <strong>${statusText}</strong>.</p>
      ${params.remarks ? `<p>Remarks: ${params.remarks}</p>` : ""}
    `,
  });
}

export async function sendFeeReminderEmail(params: {
  to: string;
  parentName: string;
  studentName: string;
  amount: string;
  dueDate: string;
  schoolName: string;
  paymentLink?: string;
}) {
  return sendEmail({
    to: params.to,
    subject: `Fee Payment Reminder — ${params.studentName}`,
    html: `
      <p>Dear ${params.parentName},</p>
      <p>This is a reminder that a fee payment of <strong>₹${params.amount}</strong>
      for ${params.studentName} is due on <strong>${params.dueDate}</strong>.</p>
      <p>School: ${params.schoolName}</p>
      ${params.paymentLink ? `<p><a href="${params.paymentLink}">Pay Online</a></p>` : ""}
    `,
  });
}
