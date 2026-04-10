import type { UserRole } from "@prisma/client";

// RBAC permission matrix
// Each permission key maps to an array of roles that can perform the action

export const PERMISSIONS = {
  // Tenant management (Super Admin only)
  "tenant:create": ["SUPER_ADMIN"],
  "tenant:read": ["SUPER_ADMIN"],
  "tenant:update": ["SUPER_ADMIN"],
  "tenant:delete": ["SUPER_ADMIN"],

  // Branch management
  "branch:create": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "branch:read": ["SUPER_ADMIN", "TENANT_ADMIN", "PROFESSOR"],
  "branch:update": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "branch:delete": ["SUPER_ADMIN", "TENANT_ADMIN"],

  // Student management
  "student:create": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "student:read": ["SUPER_ADMIN", "TENANT_ADMIN", "PROFESSOR"],
  "student:update": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "student:delete": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "student:import": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "student:view_own": ["PARENT"], // parents can only see their children

  // Staff management
  "staff:create": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "staff:read": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "staff:update": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "staff:delete": ["SUPER_ADMIN", "TENANT_ADMIN"],
  "staff:view_own": ["PROFESSOR", "SUPPORT_STAFF"], // staff can see their own profile

  // Attendance
  "attendance:mark": ["PROFESSOR", "SUPPORT_STAFF"],
  "attendance:read_class": ["PROFESSOR", "TENANT_ADMIN", "SUPER_ADMIN"],
  "attendance:read_all": ["TENANT_ADMIN", "SUPER_ADMIN"],
  "attendance:read_own": ["PROFESSOR", "SUPPORT_STAFF"],
  "attendance:view_child": ["PARENT"],

  // Marks
  "marks:enter": ["PROFESSOR"],
  "marks:read_class": ["PROFESSOR", "TENANT_ADMIN"],
  "marks:read_all": ["TENANT_ADMIN", "SUPER_ADMIN"],
  "marks:view_child": ["PARENT"],
  "marks:audit_view": ["TENANT_ADMIN", "SUPER_ADMIN"],

  // Timetable
  "timetable:create": ["TENANT_ADMIN", "SUPER_ADMIN"],
  "timetable:read": ["TENANT_ADMIN", "PROFESSOR", "SUPER_ADMIN"],
  "timetable:view": ["TENANT_ADMIN", "PROFESSOR", "SUPPORT_STAFF"],
  "timetable:manage": ["TENANT_ADMIN"],
  "timetable:ai_generate": ["TENANT_ADMIN"],

  // Exams & Question Papers
  "exam:create": ["TENANT_ADMIN"],
  "exam:read": ["TENANT_ADMIN", "PROFESSOR"],
  "qpaper:upload": ["PROFESSOR"],
  "qpaper:review": ["TENANT_ADMIN"],

  // Leave management
  "leave:apply_self": ["PROFESSOR", "SUPPORT_STAFF"],
  "leave:apply_for_student": ["PARENT"],
  "leave:approve": ["TENANT_ADMIN"],
  "leave:read_all": ["TENANT_ADMIN", "SUPER_ADMIN"],
  "leave:read_own": ["PROFESSOR", "SUPPORT_STAFF", "PARENT"],
  "leave:manage_policy": ["TENANT_ADMIN"],

  // Finance
  "finance:manage": ["TENANT_ADMIN", "SUPER_ADMIN"],
  "finance:collect_fees": ["TENANT_ADMIN"],
  "finance:view_reports": ["TENANT_ADMIN", "SUPER_ADMIN"],
  "finance:view_salary": ["PROFESSOR", "SUPPORT_STAFF"],
  "finance:view_bills": ["PARENT"],

  // Admissions pipeline
  "admission:view": ["TENANT_ADMIN", "SUPER_ADMIN"],
  "admission:manage": ["TENANT_ADMIN"],

  // Hiring pipeline
  "hiring:manage": ["TENANT_ADMIN"],

  // PTM
  "ptm:schedule": ["PROFESSOR", "TENANT_ADMIN"],
  "ptm:view": ["PROFESSOR", "TENANT_ADMIN", "PARENT"],

  // Notifications
  "notification:send": ["TENANT_ADMIN", "PROFESSOR"],
  "notification:send_all": ["TENANT_ADMIN"],

  // Certificates
  "certificate:issue": ["TENANT_ADMIN"],
  "certificate:view": ["PARENT", "PROFESSOR", "TENANT_ADMIN"],

  // AI features
  "ai:question_paper": ["PROFESSOR", "TENANT_ADMIN"],
  "ai:timetable": ["TENANT_ADMIN"],
  "ai:performance_report": ["PROFESSOR", "TENANT_ADMIN"],

  // Performance Reports
  "performance-report:view": ["TENANT_ADMIN", "PROFESSOR", "PARENT"],
  "performance-report:manage": ["TENANT_ADMIN"],

  // Online classes
  "online_class:schedule": ["PROFESSOR", "TENANT_ADMIN"],
  "online_class:view": ["PROFESSOR", "TENANT_ADMIN", "SUPPORT_STAFF", "PARENT"],
  "online_class:manage": ["TENANT_ADMIN"],

  // Alumni portal
  "alumni:view": ["TENANT_ADMIN"],
  "alumni:verify": ["TENANT_ADMIN"],

  // Analytics
  "analytics:school": ["TENANT_ADMIN", "SUPER_ADMIN"],
  "analytics:class": ["PROFESSOR", "TENANT_ADMIN"],
  "analytics:own_child": ["PARENT"],
} as const satisfies Record<string, UserRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: UserRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly UserRole[]).includes(role);
}

export function canAny(role: UserRole, permissions: Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

export function canAll(role: UserRole, permissions: Permission[]): boolean {
  return permissions.every((p) => can(role, p));
}
