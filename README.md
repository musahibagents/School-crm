# School CRM

Multi-tenant school ERP/CRM — Next.js 14 + Prisma + Supabase.

## Stack
- Next.js 14 (App Router), TypeScript, Tailwind
- Prisma + Supabase (Postgres)
- NextAuth v5
- Resend (email), Pusher (realtime), Vercel

## Structure
- `(auth)` — login/auth routes
- `(super-admin)` — cross-tenant admin
- `(tenant)` — per-school admin app
- `alumni`, `public` — non-authed surfaces

## Domain
Multi-tenant (`Tenant`/`Branch`) school management: students, staff, guardians,
classes/sections/subjects, attendance (student + staff), exams/marks/question
papers, timetable, leave, fees (structure/payment/installments/concessions/
reminders), payroll (salary slips), admissions pipeline, ID cards/QR, hiring,
notifications, PTM scheduling, calendar/holidays, performance reports,
certificates, online classes, alumni profiles, promotions, circulars,
messaging, audit log.

## Setup
```bash
npm install
cp .env.example .env   # fill DB + service keys
npm run db:generate
npm run db:migrate
npm run dev
```

## Scripts
`db:push`, `db:seed`, `db:studio`, `type-check`.
