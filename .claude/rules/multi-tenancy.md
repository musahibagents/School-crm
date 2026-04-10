---
description: Enforces multi-tenant data isolation patterns
globs: ["src/app/api/**/*.ts", "src/app/(tenant)/**/*.tsx", "src/app/(tenant)/**/*.ts"]
---

# Multi-Tenancy Rules

## Mandatory tenantId Filtering
Every database query on a tenant-scoped table MUST include a `tenantId` filter. Never query Student, Staff, Class, Subject, Mark, Attendance, FeePayment, Leave, or any tenant-owned table without `where: { tenantId }`.

## How to Get tenantId
- **API routes**: Extract from session via `auth()` → `session.user.tenantId`
- **Server components**: Same — `auth()` from `@/lib/auth`
- **Middleware**: Resolved from URL path segment `[schoolCode]` and injected as `x-tenant-id` header

## Prisma Query Pattern
```typescript
// CORRECT
const students = await prisma.student.findMany({
  where: { tenantId: session.user.tenantId, ...otherFilters },
});

// WRONG — cross-tenant data leak
const students = await prisma.student.findMany({
  where: { ...otherFilters },
});
```

## Cross-Tenant Access
Only `SUPER_ADMIN` role may query across tenants (e.g., admin analytics). All other roles are scoped to their own `tenantId`.

## Branch Scoping
Within a tenant, some queries also filter by `branchId` (e.g., attendance, timetable). Use `session.user.branchId` when the data is branch-specific.
