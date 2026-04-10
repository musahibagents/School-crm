# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## What This Is

Multi-tenant K-12 School CRM SaaS for Indian schools (300–2000 students). One platform, many schools. Each school can have multiple branches. Five roles: Super Admin (agency), Tenant Admin/C-Suite, Professor, Guardian/Parent, Support Staff.

## Setup (First Time)

Node.js is required. Install it via [nodejs.org](https://nodejs.org) or Homebrew:
```bash
brew install node
# or: nvm install --lts
```

Then from the `school-crm/` directory:
```bash
npm install                    # install all dependencies
npx shadcn@latest init         # when prompted: New York style, zinc, CSS variables: yes
cp .env.example .env.local     # fill in your credentials
npx prisma migrate dev --name init
npm run db:seed                # creates super admin + demo school
npm run dev                    # start on localhost:3000
```

## Commands

```bash
# Dev
npm run dev

# Database
npx prisma migrate dev         # create + apply migration
npx prisma migrate deploy      # apply in production
npm run db:seed                # seed super admin + demo tenant
npx prisma studio              # visual DB browser
npx prisma generate            # regenerate client after schema change

# Type checking
npx tsc --noEmit

# Build
npm run build
```

> The project directory is at `school-crm/` inside the workspace root (`Desktop/School CRM/school-crm/`).

---

## Tech Stack

| Layer | Library |
|---|---|
| Framework | Next.js 14 App Router, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| Auth | NextAuth.js v5 (`next-auth@beta`) |
| UI | Tailwind CSS + shadcn/ui |
| AI | Anthropic SDK (`@anthropic-ai/sdk`, model: `claude-sonnet-4-6`) |
| SMS | MSG91 (DLT-registered templates, mandatory in India) |
| Email | Resend |
| Real-time | Pusher |
| File Storage | Supabase Storage |
| Charts | Recharts |
| PDF | @react-pdf/renderer |
| Forms | React Hook Form + Zod |
| Import | papaparse (CSV) + xlsx (Excel) |
| Signature | react-signature-canvas |

---

## Architecture

### Multi-Tenancy
Shared database, row-level isolation. Every tenant-scoped table has a `tenantId` column. **Never query a tenant table without filtering by `tenantId`** — use the `withTenant()` helper in `src/lib/auth-helpers.ts`.

Tenant is resolved in `src/middleware.ts` from the URL path segment (`/schools/[schoolCode]/...`) and injected as the `x-tenant-id` request header. All server components and API routes read from this header.

### Auth
NextAuth v5 with two providers:
1. **Credentials** — login by `uniqueId` (not email). Staff and parents may not have email. Password is bcrypt-hashed.
2. **Google OAuth** — linked to an existing user by email.

JWT callbacks store `role`, `tenantId`, `branchId`, `uniqueId`. Type extensions are in `src/types/auth.ts`.

Post-login redirects:
- `SUPER_ADMIN` → `/admin/dashboard`
- `TENANT_ADMIN | PROFESSOR | SUPPORT_STAFF` → `/schools/[schoolCode]/dashboard`
- `PARENT` (Guardian) → `/schools/[schoolCode]/parent/dashboard`

Default password = DOB in `DDMMYYYY`. Forced change on first login (`User.mustChangePassword`).

### Unique ID System
Two separate identifiers on `Student`:
- `admissionNumber` — legal ID (printed on Transfer Certificate, marksheets). School-controlled, never auto-changed.
- `uniqueId` — system login key. Auto-generated, never reused. Format: `{YYYY}{BOARD}{CLASS_2DIG}{SECTION}{SCHOOLCODE}{SEQ_3DIG}` e.g. `2024CBSE07ADPS001`.

Staff unique ID format: `{YYYY}{INITIALS_3CHAR}{SCHOOLCODE}{SEQ_3DIG}` e.g. `2024RSDPS001`.

Generation is atomic via `IdSequence` table — Prisma transaction with `upsert` + increment. See `src/lib/id-generator.ts`.

### Route Groups
```
src/app/
  (auth)/             ← login, no shared layout
  (super-admin)/      ← agency-level admin
  (tenant)/
    [schoolCode]/     ← all school-level pages (C-Suite, Professor, Staff)
    parent/           ← separate UX for guardians
  api/v1/             ← REST API routes
  public/             ← no-auth routes (admission form, QR landing)
  alumni/[schoolCode] ← alumni self-service portal
```

### Roles & Permissions
RBAC matrix in `src/lib/permissions.ts`. Roles: `SUPER_ADMIN | TENANT_ADMIN | PROFESSOR | PARENT | SUPPORT_STAFF`.

Middleware enforces route-level role guards. Use `requireRole()` server-side helper in API routes and server components.

### Guardian / Family Model
`Guardian` (not `ParentProfile`) links to multiple students via `GuardianStudent`. Supports:
- One parent, two children at same school → one login, child switcher in parent portal
- Divorced parents → two `Guardian` records per `Student`, each with own login
- `canApplyLeave` and `receivesNotifications` flags are per `GuardianStudent` row, not per guardian

### Marks Audit Log
Every `Mark` create or update writes to `AuditLog` with `entityType: "Mark"`, `oldData`, `newData`, `userId`, `ipAddress`. Schools can face legal liability for grade tampering — this log must never be deleted. C-Suite can view the marks audit trail in the academic analytics section.

### AI Features
All AI calls use streaming: `anthropic.messages.stream()` with `claude-sonnet-4-6`. Three main flows:
1. **Question Paper** — input: subject, exam type, previous paper content, syllabus → structured CBSE/ICSE JSON paper
2. **Timetable** — input: class-subject-teacher matrix + constraints → weekly timetable JSON, validated for double-booking
3. **Performance Report** — cron (weekly/monthly) or on-demand → 150–200 word parent-friendly report per student

Substitute assignment on teacher leave: find free teachers for that period → SMS via MSG91 → new `TimetableSlot` with `isAdditionalClass: true`.

### SMS (DLT Compliance)
Indian law requires all bulk SMS to use pre-registered DLT templates. Template IDs in `.env`:
```
MSG91_AUTH_KEY=
MSG91_TEMPLATE_ATTENDANCE_ABSENT=
MSG91_TEMPLATE_FEE_DUE=
MSG91_TEMPLATE_SUBSTITUTE_CLASS=
MSG91_TEMPLATE_CREDENTIALS=
MSG91_TEMPLATE_LEAVE_STATUS=
```
Never send free-form SMS — always use a registered template ID.

### Leave Anti-Misuse (Parent Portal)
Parent leave applications require:
1. Live camera photo (`getUserMedia`, no file upload) with timestamp burned into canvas
2. `react-signature-canvas` digital signature
3. IP address logged server-side

Both are mandatory fields enforced on the backend for `PARENT` role applications.

### Finance Flow
`FeeStructure` (annual plan) → auto-generate `FeePayment` records on due dates → staff marks paid → PDF receipt via `@react-pdf/renderer`. Daily cron flags overdue, sends SMS. Month-end cron generates `SalarySlip` from attendance data for C-Suite approval.

### Bulk Import
CSV/Excel → papaparse/xlsx parse → column mapping UI → Zod validation per row → `prisma.createMany` in batches of 50 → generate uniqueIds → SMS credentials to parents. Error rows downloadable as CSV.

### Online Classes
`OnlineClassSession` stores Zoom/Meet link, recording URL, and attendance (student IDs). Linked to `classId` + `subjectId`. Professors create sessions; recordings stored in Supabase Storage.

### Alumni Portal
`/alumni/[schoolCode]` — public-facing, graduates self-register (link to their student record by admissionNumber + DOB). C-Suite verifies. `AlumniProfile` stores graduation year, current institution, LinkedIn. No access to current school data.

---

## Key Files

| File | Purpose |
|---|---|
| `prisma/schema.prisma` | Full DB schema — source of truth for all models |
| `src/lib/auth.ts` | NextAuth v5 config (Credentials + Google) |
| `src/middleware.ts` | Tenant resolution + role-based route guards |
| `src/lib/id-generator.ts` | Atomic unique ID generation for students/staff |
| `src/lib/permissions.ts` | RBAC matrix — what each role can do |
| `src/lib/prisma.ts` | Prisma client singleton |
| `src/lib/auth-helpers.ts` | `withTenant()`, `requireRole()`, session helpers |
| `src/lib/ai/client.ts` | Anthropic SDK singleton |
| `src/lib/sms.ts` | MSG91 wrapper (always use DLT template IDs) |
| `src/types/auth.ts` | NextAuth type extensions (role, tenantId on session) |

---

## Environment Variables

```env
# Database
DATABASE_URL=

# NextAuth
NEXTAUTH_SECRET=
NEXTAUTH_URL=

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Anthropic AI
ANTHROPIC_API_KEY=

# MSG91 SMS
MSG91_AUTH_KEY=
MSG91_TEMPLATE_ATTENDANCE_ABSENT=
MSG91_TEMPLATE_FEE_DUE=
MSG91_TEMPLATE_SUBSTITUTE_CLASS=
MSG91_TEMPLATE_CREDENTIALS=
MSG91_TEMPLATE_LEAVE_STATUS=

# Email
RESEND_API_KEY=

# Pusher (real-time)
PUSHER_APP_ID=
PUSHER_KEY=
PUSHER_SECRET=
PUSHER_CLUSTER=
NEXT_PUBLIC_PUSHER_KEY=
NEXT_PUBLIC_PUSHER_CLUSTER=

# Supabase Storage
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

---

## Critical Constraints

- **Never query tenant tables without `tenantId` filter** — prevents cross-tenant data leaks
- **Marks audit log is append-only** — no deletes, no updates to `AuditLog` rows where `entityType = "Mark"`
- **SMS must use DLT template IDs** — free-form SMS will be blocked by Indian telecom regulators
- **Parent leave photo must be live camera** — `getUserMedia` only, no `<input type="file">` for the photo field
- **`admissionNumber` is the legal ID** — appears on Transfer Certificates and marksheets; `uniqueId` is the login/system ID
- **`uniqueId` is never reused** — even if a student transfers or a staff member leaves, the ID is retired
