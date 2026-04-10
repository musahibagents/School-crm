---
description: Authentication and authorization patterns
globs: ["src/app/**/*.ts", "src/app/**/*.tsx", "src/lib/auth*.ts"]
---

# Auth Patterns

## Session Access
```typescript
import { auth } from "@/lib/auth";
const session = await auth();
// session.user has: id, role, tenantId, branchId, uniqueId, tenantSlug, mustChangePassword
```

## Role Check
```typescript
import { requireRole } from "@/lib/auth-helpers";
await requireRole(["TENANT_ADMIN", "PROFESSOR"]); // throws if not authorized
```

## Permission Check
```typescript
import { can } from "@/lib/permissions";
if (!can(session.user.role, "marks:edit")) {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}
```

## Roles Hierarchy
- `SUPER_ADMIN` — platform owner, cross-tenant access
- `TENANT_ADMIN` — school admin/C-Suite, full access within their tenant
- `PROFESSOR` — teacher, access to own classes/subjects
- `PARENT` — guardian, access to own children's data only
- `SUPPORT_STAFF` — limited access (self-attendance, salary, notifications)

## Login Flow
Users log in with `uniqueId` (not email). Default password is DOB in `DDMMYYYY` format. `mustChangePassword: true` forces redirect to `/change-password` before accessing any other page.

## Protected vs Public Paths
Public paths (no auth required): `/login`, `/change-password`, `/public/*`, `/alumni/*`, `/api/auth/*`, `/api/v1/auth/*`, `/api/v1/alumni/*`, `/api/public/*`
