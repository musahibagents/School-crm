Review the specified files (or recent git changes if no files specified) against School CRM project conventions:

$ARGUMENTS: file paths to review, or "staged" for staged changes, or "recent" for last commit

Check for:

1. **Multi-tenancy**: Every tenant-scoped query MUST filter by `tenantId`. Flag any Prisma query on tenant tables missing this filter.

2. **Auth**: Protected routes must call `auth()` and check session. Role/permission checks must be present where needed.

3. **Marks audit**: Any code that creates or updates marks MUST write to AuditLog with `entityType: "Mark"`.

4. **SMS compliance**: Any SMS-sending code must use DLT template IDs, never free-form text.

5. **Input validation**: API routes accepting user input must validate with Zod schemas.

6. **Error handling**: API routes must return proper HTTP status codes and `{ error: "message" }` format.

7. **Security**: Check for SQL injection (raw queries), XSS (unescaped user content in JSX), missing auth checks on sensitive endpoints.

8. **Parent leave**: Leave applications from PARENT role must require camera photo + signature.

Report issues grouped by severity: CRITICAL (security/data leak), WARNING (convention violation), INFO (suggestion).
