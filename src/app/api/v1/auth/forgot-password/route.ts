import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { authLimiter } from "@/lib/rate-limit";
import { withRateLimit } from "@/lib/rate-limit-middleware";
import crypto from "crypto";

async function handler(req: NextRequest) {
  const body = await req.json();
  const { uniqueId } = body;

  if (!uniqueId || typeof uniqueId !== "string") {
    return NextResponse.json(
      { error: "School ID is required" },
      { status: 400 }
    );
  }

  // Always return success to prevent user enumeration
  const successResponse = NextResponse.json({
    message:
      "If an account with that ID exists and has an email, a reset link has been sent.",
  });

  const user = await prisma.user.findUnique({
    where: { uniqueId: uniqueId.trim().toUpperCase() },
    select: { id: true, email: true, name: true, isActive: true },
  });

  if (!user || !user.isActive || !user.email) {
    return successResponse;
  }

  // Generate a secure token — 48 bytes hex
  const resetToken = crypto.randomBytes(48).toString("hex");
  const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await prisma.user.update({
    where: { id: user.id },
    data: { resetToken, resetTokenExpiry },
  });

  const baseUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const resetUrl = `${baseUrl}/reset-password?token=${resetToken}`;

  await sendEmail({
    to: user.email,
    subject: "Reset Your Password — School CRM",
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #1f2937;">Password Reset Request</h2>
        <p style="color: #4b5563;">Hi ${user.name},</p>
        <p style="color: #4b5563;">
          We received a request to reset your password. Click the button below to set a new password.
          This link expires in <strong>1 hour</strong>.
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${resetUrl}"
             style="display: inline-block; padding: 12px 32px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
            Reset Password
          </a>
        </div>
        <p style="color: #9ca3af; font-size: 13px;">
          If you didn't request this, you can safely ignore this email. Your password won't be changed.
        </p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
        <p style="color: #9ca3af; font-size: 12px;">School CRM — K-12 School Management Platform</p>
      </div>
    `,
    text: `Hi ${user.name}, reset your password here: ${resetUrl} — This link expires in 1 hour.`,
  });

  return successResponse;
}

export const POST = withRateLimit(authLimiter, handler);
