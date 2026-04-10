import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";

// Notification preferences are stored in-memory / local state for now.
// The Tenant model doesn't have a notificationConfig/settings JSON field.
// In production, you'd add a `notificationConfig Json?` column to Tenant
// or create a separate TenantSettings model.
//
// For now, this API returns sensible defaults and accepts PATCH updates
// that would persist once the schema is extended.

const NOTIFICATION_EVENT_TYPES = [
  "attendance_absent",
  "fee_due_reminder",
  "leave_status_update",
  "exam_schedule_alert",
  "general_announcement",
] as const;

type NotificationEventType = (typeof NOTIFICATION_EVENT_TYPES)[number];

interface NotificationPreferences {
  [key: string]: { sms: boolean; email: boolean; inApp: boolean };
}

// Default preferences
function getDefaultPreferences(): NotificationPreferences {
  return {
    attendance_absent: { sms: true, email: false, inApp: true },
    fee_due_reminder: { sms: true, email: true, inApp: true },
    leave_status_update: { sms: true, email: false, inApp: true },
    exam_schedule_alert: { sms: false, email: true, inApp: true },
    general_announcement: { sms: false, email: true, inApp: true },
  };
}

const updateNotificationsSchema = z.object({
  preferences: z.record(
    z.enum(NOTIFICATION_EVENT_TYPES as unknown as [string, ...string[]]),
    z.object({
      sms: z.boolean(),
      email: z.boolean(),
      inApp: z.boolean(),
    })
  ),
});

export async function GET() {
  const tenantId = headers().get("x-tenant-id");
  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  try {
    // Return defaults since schema doesn't have notification config yet.
    // When schema is extended, fetch from prisma.tenant.findUnique({ where: { id: tenantId } })
    const preferences = getDefaultPreferences();

    const smsTemplates = [
      {
        event: "attendance_absent",
        label: "Attendance Absent Alert",
        template:
          "Dear {parent_name}, your ward {student_name} of {class} was marked absent on {date}. -{{school_name}}",
      },
      {
        event: "fee_due_reminder",
        label: "Fee Due Reminder",
        template:
          "Dear {parent_name}, fee of Rs.{amount} for {student_name} is due on {due_date}. Pay at school office. -{{school_name}}",
      },
      {
        event: "leave_status_update",
        label: "Leave Status Update",
        template:
          "Dear {name}, your leave application from {from_date} to {to_date} has been {status}. -{{school_name}}",
      },
    ];

    return NextResponse.json({ preferences, smsTemplates });
  } catch (error) {
    console.error("GET /api/v1/settings/notifications error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const tenantId = headers().get("x-tenant-id");
  const userRole = headers().get("x-user-role");

  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant" }, { status: 400 });
  }

  if (userRole !== "TENANT_ADMIN" && userRole !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = updateNotificationsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // When schema is extended with a notificationConfig JSON field on Tenant:
    // await prisma.tenant.update({
    //   where: { id: tenantId },
    //   data: { notificationConfig: parsed.data.preferences },
    // });

    // For now, acknowledge the update
    return NextResponse.json({
      success: true,
      preferences: parsed.data.preferences,
      message:
        "Notification preferences updated. Note: Full persistence requires a schema migration to add a notificationConfig field to the Tenant model.",
    });
  } catch (error) {
    console.error("PATCH /api/v1/settings/notifications error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
