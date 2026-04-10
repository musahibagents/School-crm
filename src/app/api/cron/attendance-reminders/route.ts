import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyCronSecret } from "@/lib/cron-auth";
import { sendAttendanceAbsentSMS } from "@/lib/sms";

/**
 * CRON: Attendance Absence Reminders
 * Schedule: Daily at 11 AM (0 11 * * *)
 *
 * 1. Find today's attendance records with status ABSENT
 * 2. For each absent student, find guardians with receivesNotifications = true
 * 3. Create Notification records (ATTENDANCE_ABSENT)
 * 4. Send SMS to guardians
 */
export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find today's absences
    const absences = await prisma.attendance.findMany({
      where: {
        date: today,
        status: "ABSENT",
        smsNotified: false,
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
      },
    });

    let absenceCount = absences.length;
    let notified = 0;

    for (const attendance of absences) {
      const student = attendance.student;
      const dateStr = today.toLocaleDateString("en-IN");

      for (const gs of student.guardianStudents) {
        const guardian = gs.guardian;
        const user = guardian.user;

        try {
          // Create in-app notification
          await prisma.notification.create({
            data: {
              tenantId: attendance.tenantId,
              recipientId: user.id,
              type: "ATTENDANCE_ABSENT",
              title: "Student Absent Today",
              message: `${student.name} was marked absent on ${dateStr}. Please contact the school if this is unexpected.`,
              channels: ["IN_APP", "SMS"],
              data: {
                attendanceId: attendance.id,
                studentId: student.id,
                date: dateStr,
              },
            },
          });

          // Send SMS if phone available
          if (user.phone) {
            await sendAttendanceAbsentSMS({
              parentPhone: user.phone,
              studentName: student.name,
              date: dateStr,
              schoolPhone: student.tenant.phone ?? "",
            });
          }

          notified++;
        } catch (guardianErr) {
          console.error(
            `[Cron:attendance-reminders] Failed to notify guardian ${user.id}:`,
            guardianErr
          );
        }
      }

      // Mark attendance as SMS-notified
      try {
        await prisma.attendance.update({
          where: { id: attendance.id },
          data: {
            smsNotified: true,
            smsNotifiedAt: new Date(),
          },
        });
      } catch (updateErr) {
        console.error(
          `[Cron:attendance-reminders] Failed to update attendance ${attendance.id}:`,
          updateErr
        );
      }
    }

    console.log(
      `[Cron:attendance-reminders] Absences: ${absenceCount}, Notified: ${notified}`
    );

    return NextResponse.json({
      success: true,
      absences: absenceCount,
      notified,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[Cron:attendance-reminders] Fatal error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
