Create a new API route in the School CRM app. The user will specify:
- $ARGUMENTS: route path and methods (e.g. "v1/students/bulk-import GET,POST")

Follow these conventions:
1. Create `route.ts` under `src/app/api/` at the specified path
2. Import `auth` from `@/lib/auth` and `NextResponse` from `next/server`
3. Authenticate: `const session = await auth()` → return 401 if missing
4. Check role with `requireRole()` or permission with `can()` as appropriate
5. Always include `tenantId` filter in Prisma queries (from `session.user.tenantId`)
6. Validate request body with Zod schemas from `src/lib/validators/` — use `.safeParse()` and return 400 with `error.flatten()` on failure
7. Support pagination for GET list endpoints: `?page=1&pageSize=20`, return `{ data, total, page, pageSize }`
8. Wrap multi-step mutations in `prisma.$transaction()`
9. Return standard format: `NextResponse.json({ data })` or `NextResponse.json({ error: "message" }, { status: 4xx })`
10. For public routes (under `/api/public/`), skip auth check
