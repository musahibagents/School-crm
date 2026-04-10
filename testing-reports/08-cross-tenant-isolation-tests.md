# Cross-Tenant Data Isolation Test Report

**Date:** 2026-04-09
**Tester:** Automated Static Analysis
**Scope:** All page.tsx and route.ts files in src/app/ using Prisma queries

---

## Test 1: Static Code Analysis -- tenantId in Page Queries

### 1.1 Findings in page.tsx Files

#### FINDING-P1: staffProfile.findUnique without tenantId (Multiple Files)

| Attribute | Detail |
|-----------|--------|
| **Files** | `src/app/(tenant)/schools/[schoolCode]/dashboard/page.tsx` (lines 231, 366), `src/app/(tenant)/schools/[schoolCode]/timetable/page.tsx` (line 29), `src/app/(tenant)/schools/[schoolCode]/online-classes/page.tsx` (line 22), `src/app/(tenant)/schools/[schoolCode]/online-classes/new/page.tsx` (line 16), `src/app/(tenant)/schools/[schoolCode]/attendance/page.tsx` (line 24), `src/app/(tenant)/schools/[schoolCode]/attendance/reports/page.tsx` (line 21), `src/app/(tenant)/schools/[schoolCode]/attendance/self/page.tsx` (line 25), `src/app/(tenant)/schools/[schoolCode]/salary/page.tsx` (line 41), `src/app/(tenant)/schools/[schoolCode]/marks/page.tsx` (line 80), `src/app/(tenant)/schools/[schoolCode]/ai/question-paper/page.tsx` (line 22), `src/app/(tenant)/schools/[schoolCode]/ptm/page.tsx` (line 16), `src/app/(tenant)/schools/[schoolCode]/performance-reports/page.tsx` (line 21) |
| **Query** | `prisma.staffProfile.findUnique({ where: { userId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** |
| **Analysis** | `userId` is from session and is globally unique (User.id is a UUID primary key), so in practice this returns the correct record. However, it violates the defense-in-depth principle. If a userId were ever reused or guessed, there is no tenant boundary. A compound query like `findFirst({ where: { userId, user: { tenantId } } })` would be safer. |

#### FINDING-P2: timetableSlot.findMany without tenantId

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/(tenant)/schools/[schoolCode]/dashboard/page.tsx` (line 239) |
| **Query** | `prisma.timetableSlot.findMany({ where: { staffProfileId: staffProfile?.id } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **HIGH** |
| **Verdict** | **FAIL** |
| **Analysis** | TimetableSlot is a tenant-scoped table. While `staffProfileId` indirectly scopes to a tenant (staff belongs to one tenant), the query does not enforce tenant isolation at the database level. If a staffProfileId were manipulated, cross-tenant timetable data could leak. |

#### FINDING-P3: onlineClassSession.findUnique without tenantId

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/(tenant)/schools/[schoolCode]/online-classes/[sessionId]/page.tsx` (line 20) |
| **Query** | `prisma.onlineClassSession.findUnique({ where: { id: params.sessionId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** (mitigated) |
| **Analysis** | The query fetches by primary key only. However, line 38 performs a post-fetch check: `if (!onlineSession || onlineSession.tenantId !== tenantId) { notFound(); }`. This is a valid pattern (fetch-then-check), but less efficient than filtering at query time. The mitigation is present so risk is reduced. |

#### FINDING-P4: class.findMany and student.findMany without tenantId in PTM page

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/(tenant)/schools/[schoolCode]/ptm/page.tsx` (lines 68, 79) |
| **Queries** | `prisma.class.findMany({ where: { id: { in: classIds } } })` and `prisma.student.findMany({ where: { id: { in: studentIds } } })` |
| **Missing Filter** | No `tenantId` in where clause for either query |
| **Risk Level** | **HIGH** |
| **Verdict** | **FAIL** |
| **Analysis** | Both class and student are tenant-scoped tables. The `classIds` and `studentIds` are derived from a previous tenant-scoped PTM query (line 43 uses tenantId), so the IDs should be correct. But these follow-up queries have no tenant guard. If the PTM query somehow returned cross-tenant data or if IDs were manipulated in the array, data could leak. |

#### FINDING-P5: class.findUnique without tenantId in performance-reports page

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/(tenant)/schools/[schoolCode]/performance-reports/page.tsx` (line 57) |
| **Query** | `prisma.class.findUnique({ where: { id: staffProfile.mentorClassId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** |
| **Analysis** | Fetches class by ID from a staff profile field. The ID comes from a staff profile which is session-scoped, so the risk is indirect. However, should include tenantId for defense in depth. |

#### FINDING-P6: Parent dashboard missing tenantId on student filter

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/(tenant)/schools/[schoolCode]/parent/dashboard/page.tsx` (line 27) |
| **Query** | `guardianStudents: { where: { student: { isActive: true } } }` |
| **Missing Filter** | No `tenantId` on the student filter within the guardianStudents include |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** |
| **Analysis** | The parent fees page (line 36) correctly uses `{ student: { isActive: true, tenantId } }` but the dashboard does not. The guardianProfile itself is user-scoped (via userId), and guardianStudent links are created per-school, so cross-tenant leak is unlikely but the inconsistency is a code smell. Compare with `parent/fees/page.tsx` line 36 which correctly includes tenantId. |

#### PASSING Pages (Sampled)

The following pages correctly include `tenantId` in all tenant-scoped queries:

| File | Status |
|------|--------|
| `dashboard/page.tsx` (admin sections) | **PASS** -- all student, feePayment, staffProfile counts use tenantId |
| `students/page.tsx` | **PASS** -- where includes tenantId |
| `staff/page.tsx` | **PASS** -- where includes `user: { tenantId }` |
| `attendance/page.tsx` | **PASS** -- all queries include tenantId |
| `marks/page.tsx` | **PASS** -- academicYear, exam, subject queries include tenantId |
| `finance/fees/page.tsx` | **PASS** -- feePayment and feeStructure queries include tenantId |
| `finance/salary/page.tsx` | **PASS** -- salarySlip query includes tenantId |
| `admissions/page.tsx` | **PASS** -- admissionInquiry includes tenantId |
| `parent/children/[studentId]/marks/page.tsx` | **PASS** -- uses guardianStudent link + tenantId |
| `parent/children/[studentId]/attendance/page.tsx` | **PASS** -- uses guardianStudent link + tenantId |
| `parent/fees/page.tsx` | **PASS** -- includes tenantId on student filter and feePayment |
| All (super-admin) pages | **PASS** (exempt) -- intentionally cross-tenant |

---

## Test 2: API Route tenantId Check

### 2.1 Findings in API route.ts Files

#### FINDING-A1: timetableSlot findUnique/update/delete without tenantId

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/timetable/[slotId]/route.ts` (lines 42, 92, 116, 132) |
| **Queries** | `findUnique({ where: { id: slotId } })`, `update({ where: { id: slotId } })`, `delete({ where: { id: slotId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **HIGH** |
| **Verdict** | **FAIL** (partially mitigated) |
| **Analysis** | The PATCH handler (line 42) fetches by ID only, then does a post-fetch tenant check at line 51-55: `if (session.user.tenantId !== existingSlot.tenantId)`. This is a valid fetch-then-check pattern. However, the DELETE handler (line 116) also fetches by ID only and checks `existingSlot.tenantId !== tenantId` at line 125. The `update` at line 92 and `delete` at line 132 operate on the raw ID without tenantId in the where clause -- if the pre-check passed, this is safe, but a race condition could theoretically allow cross-tenant mutation. |

#### FINDING-A2: salarySlip.findUnique without tenantId

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/salary/[slipId]/download/route.ts` (line 22) |
| **Query** | `prisma.salarySlip.findUnique({ where: { id: params.slipId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** (mitigated) |
| **Analysis** | Post-fetch check at line 40: `if (slip.tenantId !== tenantId)` returns 403. Valid fetch-then-check pattern. |

#### FINDING-A3: feePayment.findUnique without tenantId

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/fees/[paymentId]/receipt/route.ts` (line 30) |
| **Query** | `prisma.feePayment.findUnique({ where: { id: paymentId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** (mitigated) |
| **Analysis** | Post-fetch check at line 58: `if (payment.tenantId !== tenantId)` returns 403. Additionally, PARENT role is checked against guardianStudent link. Valid mitigation. |

#### FINDING-A4: subject.update without tenantId verification

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/academics/subjects/route.ts` (line 110) |
| **Query** | `prisma.subject.update({ where: { id } })` |
| **Missing Filter** | No `tenantId` in where clause; no pre-fetch tenant check |
| **Risk Level** | **CRITICAL** |
| **Verdict** | **FAIL** |
| **Analysis** | The PATCH handler updates a subject by ID without first verifying it belongs to the current tenant. The function calls `requireTenantAccess(tenantId)` for role checking, but the subject ID comes from the query param and is used directly in the update. An authenticated user from SchoolA could update a subject belonging to SchoolB by providing SchoolB's subject ID. Compare with the DELETE handler at line 142 which correctly does `findFirst({ where: { id, tenantId } })` before deleting. |

#### FINDING-A5: academicYear.update and delete without tenantId in where

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/academics/years/route.ts` (lines 131, 156) |
| **Queries** | `prisma.academicYear.update({ where: { id } })` and `prisma.academicYear.delete({ where: { id } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **CRITICAL** |
| **Verdict** | **FAIL** |
| **Analysis** | PATCH handler: The `updateMany` at line 125 correctly uses tenantId, but the actual `update` at line 131 uses only `{ id }`. DELETE handler at line 156 deletes by ID with no tenant check at all. An authenticated user could delete or modify another school's academic year by providing its ID. |

#### FINDING-A6: student.findUniqueOrThrow without tenantId in report-card

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/reports/report-card/route.ts` (line 32) |
| **Query** | `prisma.student.findUniqueOrThrow({ where: { id: studentId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** (mitigated) |
| **Analysis** | The caller at line 244 validates that session tenantId matches the provided tenantId. However, the `buildReportCardData` function fetches the student by ID without verifying the student belongs to that tenant. The tenantId is used in subsequent exam/marks queries, so only the student's basic info (name, class, section) could leak. |

#### FINDING-A7: class.findUnique and academicYear.findUnique without tenantId in bulk report-card

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/reports/report-card/bulk/route.ts` (lines 65, 69) |
| **Queries** | `prisma.class.findUnique({ where: { id: classId } })` and `prisma.academicYear.findUnique({ where: { id: academicYearId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** |
| **Analysis** | These fetch class and academic year names for filename generation. While the students query above (line 44) correctly uses tenantId, these lookups do not. Low data sensitivity (just names for filenames) but violates isolation principle. |

#### FINDING-A8: student.findMany without tenantId in PTM meetings

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/ptm/meetings/route.ts` (line 75) |
| **Query** | `prisma.student.findMany({ where: { id: { in: studentIds } } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** |
| **Analysis** | studentIds are derived from meetings which were fetched with a guardian link. Low risk of cross-tenant leak but missing defense-in-depth. |

#### FINDING-A9: staffProfile.findUnique without tenantId (Multiple API routes)

| Attribute | Detail |
|-----------|--------|
| **Files** | `src/app/api/v1/marks/route.ts` (line 46), `src/app/api/v1/salary/route.ts` (line 33), `src/app/api/v1/question-papers/route.ts` (line 45), `src/app/api/v1/performance-reports/route.ts` (line 68) |
| **Query** | `prisma.staffProfile.findUnique({ where: { userId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** |
| **Analysis** | Same pattern as FINDING-P1. userId is from session and globally unique, so practical risk is low, but tenantId should be included for defense in depth. |

#### FINDING-A10: branch.findUnique without tenantId in AI timetable

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/ai/timetable/route.ts` (line 40) |
| **Query** | `prisma.branch.findUnique({ where: { id: body.branchId } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **HIGH** |
| **Verdict** | **FAIL** |
| **Analysis** | `branchId` comes from the request body (user-controlled). An authenticated user could provide a branchId from another school. The branch name is used in the AI prompt, and subsequent queries (line 46) do correctly include tenantId for classes. |

#### FINDING-A11: staffProfile queries without tenantId in timetable conflicts

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/timetable/conflicts/route.ts` (line 80) |
| **Query** | `prisma.staffProfile.findMany({ where: { id: { in: staffIds } } })` |
| **Missing Filter** | No `tenantId` in where clause |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** |
| **Analysis** | staffIds are derived from timetable slots which should be tenant-scoped. Missing defense-in-depth. |

#### Passing API Routes (Sampled)

| File | Status |
|------|--------|
| `api/v1/students/route.ts` | **PASS** -- tenantId used in all queries |
| `api/v1/staff/route.ts` | **PASS** -- `user: { tenantId }` |
| `api/v1/attendance/route.ts` | **PASS** -- tenantId in where clause |
| `api/v1/leaves/route.ts` | **PASS** -- tenantId used |
| `api/v1/notifications/route.ts` | **PASS** -- tenantId + recipientId |
| `api/v1/branches/route.ts` | **PASS** -- tenantId in all queries |
| `api/v1/fees/route.ts` | **PASS** -- tenantId used |
| `api/v1/finance/fee-structure/route.ts` | **PASS** -- tenantId in all queries |
| `api/v1/finance/salary/generate/route.ts` | **PASS** -- tenantId in all queries |
| `api/v1/exams/route.ts` | **PASS** -- tenantId in all CRUD operations |
| `api/v1/admissions/route.ts` | **PASS** -- tenantId used |
| `api/v1/ptm/route.ts` | **PASS** -- tenantId in session queries |
| `api/v1/settings/*` | **PASS** -- tenantId used consistently |
| `api/v1/export/*` | **PASS** -- tenantId in all export queries |

---

## Test 3: Session tenantId Validation (Middleware)

#### FINDING-M1: Middleware does not validate schoolCode matches session tenantSlug

| Attribute | Detail |
|-----------|--------|
| **File** | `src/middleware.ts` (lines 67-75) |
| **Issue** | Route guard checks `pathname.startsWith("/schools")` but does NOT verify that `[schoolCode]` in the URL matches `session.user.tenantSlug` |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** (mitigated by server-side queries) |
| **Analysis** | A user with session for SchoolA (tenantSlug="DPS") could navigate to `/schools/OTHER/dashboard`. The middleware would allow it because the path starts with `/schools`. However, all server components and API routes use `session.user.tenantId` (from JWT, not from URL) for Prisma queries. This means: (1) The user would see their OWN school's data rendered at the wrong URL. (2) No actual cross-tenant data leak occurs through queries. (3) The URL mismatch could cause confusion and is a UX bug. **Recommended fix:** Add URL-session mismatch check in middleware: if `pathname` contains a schoolCode that differs from `session.user.tenantSlug`, redirect to the correct URL. |

---

## Test 4: Parent Data Scoping

#### FINDING-PR1: Parent dashboard does not scope students by tenantId

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/(tenant)/schools/[schoolCode]/parent/dashboard/page.tsx` (line 27) |
| **Query** | `guardianStudents: { where: { student: { isActive: true } } }` |
| **Missing Filter** | `tenantId` not included in student filter |
| **Risk Level** | **MEDIUM** |
| **Verdict** | **FAIL** |
| **Analysis** | Compare with `parent/fees/page.tsx` line 36 which correctly uses `{ student: { isActive: true, tenantId } }`. The dashboard omits tenantId. If a guardian had children across multiple schools (multi-tenant scenario), this would show all children regardless of which school portal they're viewing. |

#### FINDING-PR2: Parent child verification is consistently implemented

| Attribute | Detail |
|-----------|--------|
| **Files** | `parent/children/[studentId]/marks/page.tsx`, `parent/children/[studentId]/attendance/page.tsx`, `parent/fees/page.tsx`, `parent/leaves/page.tsx` |
| **Verdict** | **PASS** |
| **Analysis** | All parent pages that access specific student data verify the guardian-student relationship via `guardianStudent.findFirst({ where: { guardian: { userId }, studentId } })`. A parent cannot see another parent's children by manipulating IDs. The `notFound()` call prevents data exposure. |

#### FINDING-PR3: Fee receipt route properly validates parent-child relationship

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/fees/[paymentId]/receipt/route.ts` (lines 62-72) |
| **Verdict** | **PASS** |
| **Analysis** | For PARENT role, the route checks `guardianStudent.findFirst({ guardian: { userId }, studentId: payment.studentId })` before returning the receipt. A parent cannot download another child's receipt. |

#### FINDING-PR4: Report card route validates parent access

| Attribute | Detail |
|-----------|--------|
| **File** | `src/app/api/v1/reports/report-card/route.ts` (lines 252-261) |
| **Verdict** | **PASS** |
| **Analysis** | PARENT role is checked against guardianStudent link before generating report card. |

---

## Summary

### Severity Distribution

| Severity | Count | Description |
|----------|-------|-------------|
| **CRITICAL** | 2 | Direct cross-tenant write/delete possible (subjects PATCH, academic years PATCH/DELETE) |
| **HIGH** | 3 | Missing tenantId on tenant-scoped read queries (timetable slots, PTM classes/students, AI branch lookup) |
| **MEDIUM** | 9 | Mitigated by post-fetch checks or indirect scoping (staffProfile by userId, fetch-then-check patterns, parent dashboard) |

### Critical Issues Requiring Immediate Fix

1. **`api/v1/academics/subjects/route.ts` PATCH** -- Add `findFirst({ where: { id, tenantId } })` before `update`, or use `updateMany({ where: { id, tenantId } })`.

2. **`api/v1/academics/years/route.ts` PATCH** -- Add tenant verification before the `update` call (similar to settings/academic route which does this correctly).

3. **`api/v1/academics/years/route.ts` DELETE** -- Add `findFirst({ where: { id, tenantId } })` check before deleting.

### High Priority Fixes

4. **Dashboard timetableSlot query** (dashboard/page.tsx line 239) -- Add `tenantId` to the where clause.

5. **PTM page class/student queries** (ptm/page.tsx lines 68, 79) -- Add `tenantId` to both where clauses.

6. **AI timetable branch lookup** (api/v1/ai/timetable/route.ts line 40) -- Verify branch belongs to tenant before using in AI prompt.

### Recommended Pattern Improvements

7. **Middleware schoolCode validation** -- Add check that URL schoolCode matches session.user.tenantSlug to prevent URL confusion.

8. **Standardize staffProfile queries** -- Use `findFirst({ where: { userId, user: { tenantId } } })` instead of `findUnique({ where: { userId } })` across all files.

9. **Parent dashboard tenantId** -- Add `tenantId` to student filter in guardianStudents include.

### Overall Verdict

| Test | Result |
|------|--------|
| Test 1: Page Query tenantId | **FAIL** -- 6 findings (0 critical, 2 high, 4 medium) |
| Test 2: API Route tenantId | **FAIL** -- 11 findings (2 critical, 1 high, 8 medium) |
| Test 3: Middleware Validation | **FAIL** -- No URL-session schoolCode match (mitigated by server-side query scoping) |
| Test 4: Parent Data Scoping | **PASS** -- All parent-child verification is correctly implemented with one minor tenantId omission |

**Overall: FAIL** -- 2 critical cross-tenant write vulnerabilities found in academic subjects and academic years API routes. These allow an authenticated user from one school to modify or delete another school's data by providing a known ID.
