Handle a Prisma schema change and migration. Steps:

1. Read `prisma/schema.prisma` to understand the current schema
2. Make the requested changes to the schema
3. Run `npx prisma generate` to regenerate the Prisma client
4. Run `npx prisma migrate dev --name $ARGUMENTS` to create and apply the migration
5. If the migration fails, read the error and fix the schema issue
6. If existing data would be affected, warn the user about potential data loss
7. After successful migration, check if any TypeScript files need updating to match the new schema (new fields, renamed fields, removed fields)
8. Run `npx tsc --noEmit` to verify no type errors were introduced
