import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { UserRole } from "@prisma/client";

// Routes that never need auth
const PUBLIC_PATHS = [
  "/login",
  "/change-password", // forced password change on first login
  "/public/",         // admission forms, QR landing pages
  "/alumni/",         // alumni self-registration (public-facing)
  "/api/auth/",       // NextAuth routes
  "/api/v1/auth/",    // auth API (change-password etc.)
  "/api/v1/alumni/",  // public alumni APIs
  "/api/public/",     // public API endpoints
];

// Role → allowed path prefixes
const ROLE_PATH_MAP: Record<UserRole, string[]> = {
  SUPER_ADMIN: ["/admin"],
  TENANT_ADMIN: ["/schools"],
  PROFESSOR: ["/schools"],
  SUPPORT_STAFF: ["/schools"],
  PARENT: ["/schools"],
};

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Allow public paths
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Root redirect
  if (pathname === "/") {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  const session = req.auth;

  // Not authenticated
  if (!session?.user) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const { role, tenantSlug, mustChangePassword } = session.user;

  // Force password change
  if (mustChangePassword && pathname !== "/change-password") {
    return NextResponse.redirect(new URL("/change-password", req.url));
  }

  // Inject tenant context headers for downstream use
  const requestHeaders = new Headers(req.headers);
  if (session.user.tenantId) {
    requestHeaders.set("x-tenant-id", session.user.tenantId);
  }
  if (tenantSlug) {
    requestHeaders.set("x-tenant-slug", tenantSlug);
  }
  requestHeaders.set("x-user-role", role);
  requestHeaders.set("x-user-id", session.user.id ?? "");

  // Role-based route guard
  const allowedPrefixes = ROLE_PATH_MAP[role] ?? [];
  const hasAccess = allowedPrefixes.some((prefix) => pathname.startsWith(prefix));

  if (!hasAccess) {
    // Redirect to their correct dashboard
    const dashboardUrl = getDashboardUrl(role, tenantSlug, req.url);
    return NextResponse.redirect(new URL(dashboardUrl, req.url));
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
});

function getDashboardUrl(role: UserRole, tenantSlug: string | null, baseUrl: string): string {
  if (role === "SUPER_ADMIN") return "/admin/dashboard";
  if (role === "PARENT") return `/schools/${tenantSlug}/parent/dashboard`;
  return `/schools/${tenantSlug}/dashboard`;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
