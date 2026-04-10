Run `npx tsc --noEmit` from the `school-crm/` directory. Parse all TypeScript errors from the output. Group errors by file path. For each file, read the file, understand the error, and fix it. Common issues to watch for:

- Missing imports (module not found)
- Prisma type mismatches (run `npx prisma generate` first if @prisma/client types are missing)
- Incorrect session.user property access (check src/types/auth.ts for the extended type)
- Missing shadcn/ui component exports
- Zod schema type inference issues

After fixing, re-run `npx tsc --noEmit` to verify. Repeat until zero errors. Report the total errors fixed.
