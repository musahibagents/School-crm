import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyCronSecret } from "@/lib/cron-auth";
import { sendFeeDueSMS } from "@/lib/sms";
import { sendFeeReminderEmail } from "@/lib/email";

/**
 * CRON: Overdue Fee Payments
 * Schedule: Daily at 6 AM (0 6 * * *)
 *
 * 1. Find PENDING FeePayments where dueDate < today
 * 2. Update status to OVERDUE, calculate lateFine
 * 3. Create Notification records (FEE_DUE)
 * 4. Send SMS/email reminders to guardians
 * 5. Record payment reminders
 */
export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find all pending/partial fee payments past due date, plus already overdue (to recalculate fine)
    const overduePayments = await prisma.feePayment.findMany({
      where: {
        status: { in: ["PENDING", "PARTIAL", "OVERDUE"] },
        dueDate: { lt: today },
      },
      include: {
        student: {
          include: {
            guardianStudents: {
              where: { receivesNotifications: true },
              include: {
                guardian: {
                  include: {
                    user: true,
                  },
                },
              },
            },
            tenant: true,
          },
        },
        feeStructure: true,
      },
    });

    let processed = 0;
    let notified = 0;

    for (const payment of overduePayments) {
      try {
        // Calculate days overdue and late fine
        const dueDate = new Date(payment.dueDate);
        const daysOverdue = Math.floor(
          (today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)
        );
        const lateFinePerDay = payment.feeStructure.lateFinePerDay
          ? Number(payment.feeStructure.lateFinePerDay)
          : 0;
        const lateFine = daysOverdue * lateFinePerDay;

        // Update payment status and late fine
        await prisma.feePayment.update({
          where: { id: payment.id },
          data: {
            status: "OVERDUE",
            lateFine,
            totalAmount:
              Number(payment.amount) + lateFine - Number(payment.discount ?? 0),
          },
        });

        processed++;

        // Notify each guardian who receives notifications
        for (const gs of payment.student.guardianStudents) {
          const guardian = gs.guardian;
          const user = guardian.user;

          try {
            // Create in-app notification
            await prisma.notification.create({
              data: {
                tenantId: payment.tenantId,
                recipientId: user.id,
                type: "FEE_DUE",
                title: "Fee Payment Overdue",
                message: `Fee payment of ₹${Number(payment.amount).toFixed(2)} for ${payment.student.name} is overdue by ${daysOverdue} day(s). Late fine: ₹${lateFine.toFixed(2)}.`,
                channels: ["IN_APP", "SMS"],
                data: {
                  feePaymentId: payment.id,
                  studentId: payment.studentId,
                  amount: Number(payment.amount),
                  lateFine,
                  daysOverdue,
                },
              },
            });

            // Send SMS if phone available
            if (user.phone) {
              await sendFeeDueSMS({
                parentPhone: user.phone,
                studentName: payment.student.name,
                amount: Number(payment.amount).toFixed(2),
                dueDate: dueDate.toLocaleDateString("en-IN"),
                schoolName: payment.student.tenant.name,
              });
            }

            // Send email if available
            if (user.email) {
              await sendFeeReminderEmail({
                to: user.email,
                parentName: user.name,
                studentName: payment.student.name,
                amount: Number(payment.amount).toFixed(2),
                dueDate: dueDate.toLocaleDateString("en-IN"),
                schoolName: payment.student.tenant.name,
              });
            }

            // Record the reminder
            await prisma.paymentReminder.create({
              data: {
                feePaymentId: payment.id,
                channel: user.phone ? "SMS" : "EMAIL",
                status: "sent",
              },
            });

            notified++;
          } catch (guardianErr) {
            console.error(
              `[Cron:overdue-fees] Failed to notify guardian ${user.id}:`,
              guardianErr
            );
          }
        }
      } catch (paymentErr) {
        console.error(
          `[Cron:overdue-fees] Failed to process payment ${payment.id}:`,
          paymentErr
        );
      }
    }

    console.log(
      `[Cron:overdue-fees] Processed: ${processed}, Notified: ${notified}`
    );

    return NextResponse.json({
      success: true,
      processed,
      notified,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[Cron:overdue-fees] Fatal error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
