Create a new page in the School CRM app. The user will specify:
- $ARGUMENTS: route path and page description (e.g. "tenant attendance/bulk-upload Bulk upload attendance from CSV")

Follow these conventions:
1. Determine the correct route group: `(super-admin)` for admin pages, `(tenant)/schools/[schoolCode]` for school pages, `(tenant)/schools/[schoolCode]/parent` for parent pages
2. Create `page.tsx` as a server component by default
3. If interactivity is needed, create a client component in a `_components/` subdirectory and import it from the server page
4. Add proper auth checks — call `auth()` and verify the role matches
5. Always filter by `tenantId` for tenant-scoped pages
6. Use shadcn/ui components from `src/components/ui/`
7. Use `lucide-react` icons
8. Follow existing page patterns in the codebase
