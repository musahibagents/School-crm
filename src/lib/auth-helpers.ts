import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { UserRole } from "@prisma/client";

export class TenantAccessError extends Error {
  constructor() {
    super("Forbidden: tenant access denied");
    this.name = "TenantAccessError";
  }
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized: not authenticated");
    this.name = "UnauthorizedError";
  }
}

/**
 * Gets the current session or redirects to login.
 * Use in server components and server actions.
 */
export async function requireSession() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session;
}

/**
 * Verifies the current user belongs to the claimed tenant.
 * SUPER_ADMIN bypasses this check.
 * Returns the verified tenantId.
 */
export async function requireTenantAccess(claimedTenantId: string) {
  const session = await requireSession();
  if (session.user.role === "SUPER_ADMIN") return claimedTenantId;
  if (session.user.tenantId !== claimedTenantId) throw new TenantAccessError();
  return claimedTenantId;
}

/**
 * Asserts the current user has one of the allowed roles.
 * Redirects to appropriate dashboard if not.
 */
export async function requireRole(allowedRoles: UserRole[]) {
  const session = await requireSession();
  if (!allowedRoles.includes(session.user.role)) {
    redirect(getDashboardPath(session.user.role, session.user.tenantSlug));
  }
  return session;
}

/**
 * Returns the correct dashboard path for a given role.
 */
export function getDashboardPath(role: UserRole, tenantSlug: string | null): string {
  if (role === "SUPER_ADMIN") return "/admin/dashboard";
  if (role === "PARENT") return `/schools/${tenantSlug}/parent/dashboard`;
  return `/schools/${tenantSlug}/dashboard`;
}

/**
 * Server-side: get session for use in API routes.
 * Returns null if not authenticated (does not redirect).
 */
export async function getSessionOrNull() {
  return auth();
}
