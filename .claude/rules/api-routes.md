---
description: API route conventions and patterns
globs: ["src/app/api/**/*.ts"]
---

# API Route Rules

## File Structure
All API routes live under `src/app/api/v1/`. Use Next.js App Router route handlers (`route.ts` with exported GET/POST/PUT/PATCH/DELETE functions).

## Authentication
- Import `auth` from `@/lib/auth`
- Call `const session = await auth()` at the top of every protected route
- Return `NextResponse.json({ error: "Unauthorized" }, { status: 401 })` if no session
- Use `requireRole()` from `@/lib/auth-helpers` for role checks

## Standard Response Format
```typescript
// Success
return NextResponse.json({ data, total, page, pageSize });

// Error
return NextResponse.json({ error: "Human-readable message" }, { status: 4xx });
```

## Pagination
Use query params `?page=1&pageSize=20`. Default pageSize is 20, max 100. Always return `total` count for client-side pagination.

## Validation
Validate request body with Zod schemas from `src/lib/validators/`. Parse with `.safeParse()` and return 400 with `error.flatten()` on failure.

## Public Routes
Routes under `src/app/api/public/` and `src/app/api/v1/auth/` do NOT require authentication. These are whitelisted in middleware.

## Cron Routes
Routes under `src/app/api/cron/` authenticate via `CRON_SECRET` Bearer token, not session. Pattern:
```typescript
const authHeader = request.headers.get("authorization");
if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
```
