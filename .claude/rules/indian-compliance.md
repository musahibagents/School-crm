---
description: India-specific regulatory compliance rules
globs: ["src/**/*.ts", "src/**/*.tsx"]
---

# Indian Compliance Rules

## SMS — DLT Templates (TRAI Regulation)
All bulk SMS in India must use pre-registered DLT template IDs. NEVER send free-form SMS text. Always use template IDs from environment variables (`MSG91_TEMPLATE_*`). The MSG91 wrapper is at `src/lib/sms.ts`.

## Marks Audit Log
The `AuditLog` table with `entityType: "Mark"` is legally required. Schools face liability for grade tampering.
- Every mark create/update MUST write an audit log entry
- Audit log entries are APPEND-ONLY — never update or delete them
- Log must include: `oldData`, `newData`, `userId`, `ipAddress`, `timestamp`

## Admission Number vs Unique ID
- `admissionNumber` is the LEGAL identifier — printed on Transfer Certificates, marksheets, government forms
- `uniqueId` is the SYSTEM identifier — used for login, internal references
- Never mix these up. `admissionNumber` is school-controlled; `uniqueId` is auto-generated and never reused.

## Currency
All monetary values are in Indian Rupees (₹ / INR). Format with `formatCurrency()` from `src/lib/utils.ts`. Fee structures use Indian conventions (lakhs, not millions).

## Phone Numbers
Indian mobile numbers are 10 digits, starting with 6-9. Validate with `indianPhoneSchema` from `src/lib/validators/common.ts`. Store without country code prefix in DB; prepend `91` only when sending SMS.

## Professional Tax & PF
Salary calculations include India-specific deductions: PF (12% of basic), Professional Tax, HRA (20% of basic), TA (fixed ₹1600). See salary generation API.
