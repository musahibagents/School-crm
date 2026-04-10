Scan and fix all broken imports across the School CRM codebase:

1. Run `npx tsc --noEmit 2>&1` and extract all "Cannot find module" and "Module not found" errors
2. For each broken import:
   - Check if the target file exists at the expected path
   - If it exists at a different path, update the import
   - If the module doesn't exist, check if it's a missing shadcn/ui component, a Prisma type, or a lib file that needs to be created
   - For `@/` path aliases, verify against `tsconfig.json` paths config
3. Also check for circular imports that may cause runtime issues
4. Re-run type check after all fixes to verify

Focus on:
- `@/lib/*` imports (auth, prisma, utils, validators, sms, ai)
- `@/components/ui/*` imports (shadcn components)
- `@prisma/client` type imports
- Relative imports between co-located components
