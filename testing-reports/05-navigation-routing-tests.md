# 05 - Navigation & Routing Tests

**Date:** 2026-04-09
**App:** School CRM (Next.js 14) at http://localhost:3000
**Method:** Static code analysis + runtime HTTP tests where possible

---

## Test 1: Post-Login Redirects

Redirect logic is in `src/middleware.ts` → `getDashboardUrl()` and the authorize callback.

| # | Test | Expected Redirect | Code Analysis | Result |
|---|------|-------------------|---------------|--------|
| 1.1 | Login as SUPER_ADMIN (SUPERADMIN001) | `/admin/dashboard` | `getDashboardUrl("SUPER_ADMIN", ...)` returns `/admin/dashboard` -- page exists at `src/app/(super-admin)/admin/dashboard/page.tsx` | **PASS** |
| 1.2 | Login as TENANT_ADMIN (2024ADMDPS001) | `/schools/DPS/dashboard` | `getDashboardUrl("TENANT_ADMIN", "DPS", ...)` returns `/schools/DPS/dashboard` -- page exists at `src/app/(tenant)/schools/[schoolCode]/dashboard/page.tsx` | **PASS** |
| 1.3 | Login as PROFESSOR (2024AKSDPS001) | `/schools/DPS/dashboard` | Falls through to default: `/schools/DPS/dashboard` -- same page as above | **PASS** |
| 1.4 | Login as PARENT (2024PRNDPS001) | `/change-password` (if mustChangePassword=true) OR `/schools/DPS/parent/dashboard` | `getDashboardUrl("PARENT", "DPS", ...)` returns `/schools/DPS/parent/dashboard` -- page exists. Middleware line 52-53 intercepts if `mustChangePassword=true` and redirects to `/change-password` -- page exists at `src/app/(auth)/change-password/page.tsx` | **PASS** |

---

## Test 2: Root URL Redirect

| # | Test | Expected | Code Analysis | Result |
|---|------|----------|---------------|--------|
| 2.1 | GET `/` | Redirect to `/login` | Middleware line 36-38: `if (pathname === "/") return NextResponse.redirect(new URL("/login", req.url))` | **PASS** |

---

## Test 3: Invalid School Code

| # | Test | Expected | Code Analysis | Result |
|---|------|----------|---------------|--------|
| 3.1 | GET `/schools/FAKESCHOOL/dashboard` (as TENANT_ADMIN) | Error or 404 | Middleware allows any `/schools/*` path for TENANT_ADMIN role (line 21-22). The `[schoolCode]` dynamic segment will match any value. Whether it 404s depends on the dashboard page's server-side data fetch -- if it queries the DB with a non-existent school code and finds nothing, behavior depends on the page implementation. A `not-found.tsx` exists at `src/app/(tenant)/schools/[schoolCode]/not-found.tsx` for explicit `notFound()` calls. | **NEEDS RUNTIME VERIFICATION** |

---

## Test 4: Non-Existent Pages

| # | Test | Expected | Code Analysis | Result |
|---|------|----------|---------------|--------|
| 4.1 | GET `/schools/DPS/nonexistent` | 404 page | No matching `page.tsx` under `[schoolCode]/nonexistent/`. Next.js will serve the `not-found.tsx` at `src/app/(tenant)/schools/[schoolCode]/not-found.tsx` | **PASS** |
| 4.2 | GET `/admin/nonexistent` | 404 page | No matching `page.tsx` under `admin/nonexistent/`. No `not-found.tsx` in admin route group, so the root `src/app/not-found.tsx` will be used | **PASS** |

---

## Test 5: Sidebar Navigation Links (Tenant Roles)

**Source:** `src/components/layout/sidebar.tsx` → `buildNavItems()`

### TENANT_ADMIN Links

| # | Sidebar Link | href (with sc=DPS) | Matching page.tsx | Result |
|---|-------------|---------------------|-------------------|--------|
| 5.1 | Dashboard | `/schools/DPS/dashboard` | `(tenant)/schools/[schoolCode]/dashboard/page.tsx` | **PASS** |
| 5.2 | Students | `/schools/DPS/students` | `(tenant)/schools/[schoolCode]/students/page.tsx` | **PASS** |
| 5.3 | Staff | `/schools/DPS/staff` | `(tenant)/schools/[schoolCode]/staff/page.tsx` | **PASS** |
| 5.4 | Admissions | `/schools/DPS/admissions` | `(tenant)/schools/[schoolCode]/admissions/page.tsx` | **PASS** |
| 5.5 | Attendance | `/schools/DPS/attendance` | `(tenant)/schools/[schoolCode]/attendance/page.tsx` | **PASS** |
| 5.6 | Marks | `/schools/DPS/marks` | `(tenant)/schools/[schoolCode]/marks/page.tsx` | **PASS** |
| 5.7 | Timetable | `/schools/DPS/timetable` | `(tenant)/schools/[schoolCode]/timetable/page.tsx` | **PASS** |
| 5.8 | Finance > Fees | `/schools/DPS/finance/fees` | `(tenant)/schools/[schoolCode]/finance/fees/page.tsx` | **PASS** |
| 5.9 | Finance > Salary | `/schools/DPS/finance/salary` | `(tenant)/schools/[schoolCode]/finance/salary/page.tsx` | **PASS** |
| 5.10 | Finance > Reports | `/schools/DPS/finance/reports` | `(tenant)/schools/[schoolCode]/finance/reports/page.tsx` | **PASS** |
| 5.11 | Leaves | `/schools/DPS/leaves` | `(tenant)/schools/[schoolCode]/leaves/page.tsx` | **PASS** |
| 5.12 | Notifications | `/schools/DPS/notifications` | `(tenant)/schools/[schoolCode]/notifications/page.tsx` | **PASS** |
| 5.13 | AI > Question Paper | `/schools/DPS/ai/question-paper` | `(tenant)/schools/[schoolCode]/ai/question-paper/page.tsx` | **PASS** |
| 5.14 | Settings | `/schools/DPS/settings` | `(tenant)/schools/[schoolCode]/settings/page.tsx` | **PASS** |

### PROFESSOR Links

| # | Sidebar Link | href (with sc=DPS) | Matching page.tsx | Result |
|---|-------------|---------------------|-------------------|--------|
| 5.15 | Dashboard | `/schools/DPS/dashboard` | exists | **PASS** |
| 5.16 | My Timetable | `/schools/DPS/timetable` | exists | **PASS** |
| 5.17 | Attendance | `/schools/DPS/attendance` | exists | **PASS** |
| 5.18 | Marks | `/schools/DPS/marks` | exists | **PASS** |
| 5.19 | Leaves | `/schools/DPS/leaves` | exists | **PASS** |
| 5.20 | Question Paper | `/schools/DPS/ai/question-paper` | exists | **PASS** |
| 5.21 | Online Classes | `/schools/DPS/online-classes` | `(tenant)/schools/[schoolCode]/online-classes/page.tsx` | **PASS** |
| 5.22 | PTM | `/schools/DPS/ptm` | `(tenant)/schools/[schoolCode]/ptm/page.tsx` | **PASS** |

### SUPPORT_STAFF Links

| # | Sidebar Link | href (with sc=DPS) | Matching page.tsx | Result |
|---|-------------|---------------------|-------------------|--------|
| 5.23 | Dashboard | `/schools/DPS/dashboard` | exists | **PASS** |
| 5.24 | My Attendance | `/schools/DPS/attendance/self` | `(tenant)/schools/[schoolCode]/attendance/self/page.tsx` | **PASS** |
| 5.25 | Leaves | `/schools/DPS/leaves` | exists | **PASS** |
| 5.26 | Salary | `/schools/DPS/salary` | `(tenant)/schools/[schoolCode]/salary/page.tsx` | **PASS** |
| 5.27 | Notifications | `/schools/DPS/notifications` | exists | **PASS** |

### SUPER_ADMIN Sidebar (admin-sidebar.tsx)

| # | Sidebar Link | href | Matching page.tsx | Result |
|---|-------------|------|-------------------|--------|
| 5.28 | Platform Overview | `/admin/dashboard` | `(super-admin)/admin/dashboard/page.tsx` | **PASS** |
| 5.29 | Schools | `/admin/tenants` | `(super-admin)/admin/tenants/page.tsx` | **PASS** |
| 5.30 | Billing | `/admin/billing` | `(super-admin)/admin/billing/page.tsx` | **PASS** |
| 5.31 | Analytics | `/admin/analytics` | `(super-admin)/admin/analytics/page.tsx` | **PASS** |

---

## Test 6: Parent Nav Links

**Source:** `src/components/layout/parent-nav.tsx`

| # | Nav Link | href (with sc=DPS) | Matching page.tsx | Result |
|---|---------|---------------------|-------------------|--------|
| 6.1 | My Children | `/schools/DPS/parent/dashboard` | `(tenant)/schools/[schoolCode]/parent/dashboard/page.tsx` | **PASS** |
| 6.2 | Fees | `/schools/DPS/parent/fees` | `(tenant)/schools/[schoolCode]/parent/fees/page.tsx` | **PASS** |
| 6.3 | Notifications | `/schools/DPS/parent/notifications` | `(tenant)/schools/[schoolCode]/parent/notifications/page.tsx` | **PASS** |
| 6.4 | Online Classes | `/schools/DPS/parent/online-classes` | `(tenant)/schools/[schoolCode]/parent/online-classes/page.tsx` | **PASS** |
| 6.5 | PTM | `/schools/DPS/parent/ptm` | `(tenant)/schools/[schoolCode]/parent/ptm/page.tsx` | **PASS** |
| 6.6 | My Profile (dropdown) | `/schools/DPS/parent/profile` | **NO page.tsx found** at `parent/profile/` | **FAIL** |
| 6.7 | Change Password (dropdown) | `/change-password` | `(auth)/change-password/page.tsx` | **PASS** |

### Issue Found

**FAIL 6.6:** The parent nav dropdown links to `/schools/{schoolCode}/parent/profile` but no `page.tsx` exists at `src/app/(tenant)/schools/[schoolCode]/parent/profile/`. This will result in a 404 when a parent clicks "My Profile".

---

## Test 7: Middleware Route Guards

**Source:** `src/middleware.ts`

### Public Routes (no auth required)

| Path Prefix | Purpose |
|-------------|---------|
| `/login` | Login page |
| `/change-password` | Forced password change |
| `/public/` | Admission forms, QR landing pages |
| `/alumni/` | Alumni self-registration |
| `/api/auth/` | NextAuth routes |
| `/api/v1/auth/` | Auth API (change-password etc.) |
| `/api/v1/alumni/` | Public alumni APIs |
| `/api/public/` | Public API endpoints |

### Protected Routes - Role Mapping

| Role | Allowed Path Prefixes |
|------|----------------------|
| SUPER_ADMIN | `/admin` |
| TENANT_ADMIN | `/schools` |
| PROFESSOR | `/schools` |
| SUPPORT_STAFF | `/schools` |
| PARENT | `/schools` |

### Middleware Behavior

| # | Scenario | Expected | Code Analysis | Result |
|---|----------|----------|---------------|--------|
| 7.1 | Unauthenticated user visits `/schools/DPS/dashboard` | Redirect to `/login?callbackUrl=/schools/DPS/dashboard` | Lines 43-47: redirects to login with callbackUrl | **PASS** |
| 7.2 | SUPER_ADMIN visits `/schools/DPS/dashboard` | Redirect to `/admin/dashboard` | Lines 68-74: no `/schools` prefix in SUPER_ADMIN allowed paths, redirects to dashboard | **PASS** |
| 7.3 | TENANT_ADMIN visits `/admin/dashboard` | Redirect to `/schools/{slug}/dashboard` | No `/admin` prefix allowed for TENANT_ADMIN | **PASS** |
| 7.4 | User with `mustChangePassword=true` visits any protected page | Redirect to `/change-password` | Lines 52-54 | **PASS** |
| 7.5 | Public route `/login` accessible without auth | Allowed | Line 31: matches PUBLIC_PATHS | **PASS** |
| 7.6 | Public route `/api/auth/csrf` accessible without auth | Allowed | Matches `/api/auth/` prefix | **PASS** |
| 7.7 | Public route `/public/admission/DPS` accessible without auth | Allowed | Matches `/public/` prefix | **PASS** |
| 7.8 | Static assets excluded from middleware | Skipped | Matcher regex at line 87-89 excludes `_next/static`, images, etc. | **PASS** |

### Note on Tenant Isolation

The middleware injects `x-tenant-id` and `x-tenant-slug` headers (lines 57-63) but does NOT validate that a TENANT_ADMIN/PROFESSOR/PARENT can only access their own school's URL. A TENANT_ADMIN for school DPS could theoretically visit `/schools/OTHER/dashboard` and the middleware would allow it -- tenant isolation relies on the page-level data fetching using `session.user.tenantId` rather than the URL parameter.

---

## Summary

| Category | Total Tests | Pass | Fail | Needs Runtime |
|----------|-------------|------|------|---------------|
| Post-Login Redirects | 4 | 4 | 0 | 0 |
| Root URL Redirect | 1 | 1 | 0 | 0 |
| Invalid School Code | 1 | 0 | 0 | 1 |
| Non-Existent Pages | 2 | 2 | 0 | 0 |
| Sidebar Nav Links (all roles) | 31 | 31 | 0 | 0 |
| Parent Nav Links | 7 | 6 | 1 | 0 |
| Middleware Route Guards | 8 | 8 | 0 | 0 |
| **TOTAL** | **54** | **52** | **1** | **1** |

### Failures

1. **FAIL 6.6 -- Parent Profile page missing:** `/schools/{schoolCode}/parent/profile` is linked from `parent-nav.tsx` dropdown but no `page.tsx` exists. Needs a new page at `src/app/(tenant)/schools/[schoolCode]/parent/profile/page.tsx`.

### Observations

- **Tenant URL cross-access:** Middleware does not prevent a user from one school accessing another school's URL paths. Security relies on DB-level tenant filtering in page components.
- **No admin not-found.tsx:** The `(super-admin)` route group lacks its own `not-found.tsx`; it falls back to the root `src/app/not-found.tsx`.
- **Test 3.1 (FAKESCHOOL):** Requires runtime verification -- behavior depends on whether the dashboard page calls `notFound()` when the school code doesn't match any tenant.

### Runtime Tests Not Executed

HTTP-based login flow tests (CSRF token fetch, credential POST, cookie capture, redirect verification) could not be executed due to tool restrictions. The analysis above is based on static code review of middleware, auth config, and page file structure. To complete runtime verification, run `curl`-based tests per the original test plan.
