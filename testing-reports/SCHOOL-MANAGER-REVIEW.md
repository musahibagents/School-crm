# School CRM — Expert Review
**Reviewer Perspective:** School Principal/Manager with 22 years of experience  
**Date:** 2026-04-10

---

## Overall Impression

This is a **very ambitious and feature-rich platform** covering admissions to alumni — the full student lifecycle. For a school manager, having everything under one roof (attendance, marks, fees, timetable, leaves, PTM, certificates, AI tools) is exactly what we need. Most ERPs I've used in 22 years only cover 60% of this.

**Rating: 7.5/10** — Strong foundation, but needs polish in day-to-day workflow areas before it's ready for a real school with 1000+ students.

---

## Feature-by-Feature Review

### 1. LOGIN & AUTHENTICATION
**What works well:**
- UniqueID-based login (not email) is perfect for Indian schools where many parents share emails
- First-login forced password change is a must-have
- Role-based redirects are correct

**Suggestions:**
- Add "Remember Me" checkbox — teachers log in every morning, this saves time
- Show school logo on login page based on school code
- Add login with phone number + OTP (many Indian parents are more comfortable with this than passwords)

**BUG:** No rate limiting on login — a student could brute-force a teacher's password. This is a real risk in schools.

---

### 2. DASHBOARD (Tenant Admin)
**What works well:**
- KPI cards (attendance %, fee collection, student count) are what I check every morning
- Attendance trend charts are useful for weekly reviews

**Suggestions:**
- Add "Today's Absentees" count with a direct link — this is the #1 thing a principal checks at 9 AM
- Add "Pending Approvals" widget (leaves, admissions, fee waivers) — I shouldn't have to navigate to each section
- Add "Birthday Today" widget — small thing but builds school culture
- Add quick action: "Send SMS to all parents" for emergency announcements (rain day, exam schedule change)
- Show teacher attendance separately from student attendance — if 3 teachers are absent, I need to arrange substitutes immediately

---

### 3. STUDENT MANAGEMENT
**What works well:**
- Bulk CSV/Excel import is essential for start-of-year enrollment
- Individual student profiles with all data in one place
- Unique ID generation system is well-thought-out

**Suggestions:**
- Add "Promote Students" bulk action — at year-end, we promote 500+ students from Class 7 to Class 8. Doing this one by one would take days
- Add "Transfer Certificate" generation directly from student profile
- Add student photo upload — we need photos for ID cards and records
- Add "Class Section Change" — students transfer between sections mid-year
- Add blood group, medical conditions, allergies fields — legally required and critical for emergencies
- Add previous school information for transfer students
- Add sibling linking — if one sibling's fee is paid, the system should show that context

**BUG:** No bulk delete or deactivate — if we import 50 students by mistake, we'd have to deactivate one by one

---

### 4. STAFF MANAGEMENT
**What works well:**
- Staff directory with filters
- Staff creation with role assignment

**Suggestions:**
- Add department/designation fields prominently — "Science Department HOD" matters more than a generic "Professor" label
- Add staff document upload (Aadhaar, PAN, qualification certificates) — required for CBSE/ICSE affiliation audits
- Add staff experience history
- Add "Currently on Leave" badge on staff list — so I know who's available today
- Add emergency contact for staff
- Add contract end date alerts — many schools hire on yearly contracts

---

### 5. ATTENDANCE
**What works well:**
- Class/section-wise daily marking is standard and correct
- Reports with export functionality

**Suggestions:**
- Add **period-wise attendance** (not just daily) — in higher classes, students bunk specific periods. CBSE requires 75% attendance per subject, not just overall
- Add SMS auto-trigger to parents when student is marked absent — this is the #1 feature parents ask for
- Add late arrival marking (Present-Late) — different from absent
- Add half-day option (left early due to illness)
- Show "Consecutive Absent" alert — if a student is absent 3+ days, flag it. Could indicate a safety issue
- Add biometric/RFID integration option — manual marking is slow for 40+ students per class
- Professor view should default to their assigned classes, not require selection

**BUG:** Attendance "finalization" mechanism is unclear — once attendance is finalized for a day, it should be locked. Currently no visible lock.

---

### 6. MARKS & EXAMINATIONS
**What works well:**
- Marks entry with audit log (append-only) is excellent for compliance
- Exam creation is straightforward
- Report card generation exists

**Suggestions:**
- Add **grade calculation** (CBSE 9-point grading: A1, A2, B1, B2, etc.) — currently seems to store raw marks only
- Add **class rank and percentile** — every parent asks "What rank is my child?"
- Add **subject-wise class average** on report card — parents want to compare with class performance
- Add **co-scholastic marks** (Art, Music, Physical Education) — mandatory on CBSE report cards
- Add **teacher remarks** field on report card — "Excellent in Mathematics, needs improvement in English"
- Add marks entry deadline — teachers procrastinate. System should send reminders 3 days before deadline
- Add **marks freeze** per exam — once results are published, no changes without principal approval
- Bulk report card PDF download (entire class at once) — printing 40 individual PDFs is painful

**BUG:** Duplicate MarksClient.tsx file found (marks/MarksClient.tsx AND marks/_components/MarksClient.tsx) — could cause confusion

---

### 7. TIMETABLE
**What works well:**
- Weekly view is clean
- AI generation concept is innovative
- Conflict detection exists

**Suggestions:**
- Add **substitute teacher assignment** — when a teacher is on leave, the system should suggest available teachers for that period
- Add **room/lab allocation** — Physics lab can't have two classes simultaneously
- Show free periods for each teacher — helps in assigning extra duties
- Add **exam timetable** (separate from regular) — exam schedules have different timing and room assignments
- Print-friendly timetable format — schools print and pin these on classroom walls
- Add period duration configuration (40 min, 45 min) — varies by school
- Show conflicts in red with clear error message

---

### 8. FINANCE / FEES
**What works well:**
- Fee structure creation
- Payment tracking with KPI cards
- Receipt generation

**Suggestions:**
- Add **online payment gateway for parents** (Razorpay/PayU) — parent-side currently only shows dues but can't pay. This is 2026, parents expect to pay online
- Add **fee concession/scholarship** management — 10-15% of students get partial fee waivers
- Add **late fee calculation** — auto-add penalty after due date
- Add **fee installment plans** — many parents can't pay annual fees at once
- Add **bus/transport fee** as a separate category — varies by distance
- Add **sibling discount** auto-calculation
- Add **fee defaulter report** sorted by days overdue — I take this to board meetings
- Add **receipt book numbering** — sequential receipt numbers for audit compliance
- Bulk fee receipt printing for a class

**BUG:** "Mark Paid" button on fees page has no onClick handler — it's completely non-functional

---

### 9. SALARY MANAGEMENT
**What works well:**
- Monthly slip generation concept
- PF/Tax calculation structure

**Suggestions:**
- Add **salary revision history** — annual increments need tracking
- Add **loan/advance deduction** — teachers take salary advances, need monthly deduction tracking
- Add **TDS certificate** (Form 16) generation — legally required
- Add **salary comparison report** — board asks "What's our total salary bill this month?"
- Add bank transfer file export (NEFT format) — most schools do bulk salary transfer

---

### 10. LEAVES
**What works well:**
- Apply/approve workflow is correct
- Parent leave with camera photo is innovative (prevents fake leave notes)
- Leave balance tracking

**Suggestions:**
- Add **leave type configuration** (Casual Leave: 12, Sick Leave: 10, Earned Leave: 15) — configurable per school
- Add **half-day leave** option — teachers often need to leave at lunch
- Add **leave calendar view** — I need to see at a glance which teachers are on leave on a given date
- Add **auto-reject if no substitute** — leave shouldn't be approved if no teacher can cover the class
- Add **medical certificate upload** for sick leave > 3 days
- Add **compensatory off** tracking — teachers who work on holidays earn comp-off

---

### 11. PARENT PORTAL
**What works well:**
- Clean dashboard with child cards
- Attendance and marks visibility
- Leave application with photo proof

**Suggestions:**
- Add **parent-teacher chat/messaging** — parents constantly ask "How is my child doing?" We need a channel for this
- Add **homework/assignment** visibility — "What homework was given today?" is the #1 parent query
- Add **school calendar** view for parents — holiday list, exam dates, PTM dates
- Add **circular/announcement** section — schools send 2-3 circulars per week
- Add **gallery** — parents love seeing photos from school events
- Add **bus tracking** — live GPS of school bus is becoming standard
- Add **fee payment history** with downloadable receipts
- Add **child's daily diary** — what was taught today in each subject

---

### 12. PTM (Parent-Teacher Meetings)
**What works well:**
- Session creation and slot management concept

**Suggestions:**
- Add **time slot calendar** UI — parents should see available 15-min slots and pick one
- Add **SMS/notification** when slot is booked
- Add **meeting notes** field — teacher writes key points discussed, visible to parent later
- Add **report card sharing** during PTM — auto-show latest grades
- Add **queue management** — show "You are 5th in line, estimated wait: 25 minutes"

---

### 13. CERTIFICATES
**What works well:**
- Multiple certificate types (Bonafide, TC, Character, Sports, etc.)
- Issue and manage workflow

**Suggestions:**
- Add **certificate templates** with school letterhead
- Add **serial number tracking** — every TC has a unique number in the school register
- Add **digital signature** of principal on certificate
- Add **QR code verification** — receiving school can verify TC authenticity
- Add **bulk certificate generation** (e.g., Bonafide for entire class for board exam forms)

---

### 14. ADMISSIONS
**What works well:**
- Full pipeline (Inquiry → Document → Test → Interview → Offer → Enrolled)
- Public admission form with QR tracking
- Convert inquiry to student enrollment

**Suggestions:**
- Add **entrance test score recording** within the pipeline
- Add **document checklist** (birth certificate, previous TC, photos, Aadhaar) with upload status
- Add **merit list generation** — auto-rank by entrance test marks
- Add **admission letter** PDF generation
- Add **seat availability dashboard** (Class 7: 60 seats, 45 filled, 15 remaining)
- Add **waiting list** management
- Add **enquiry source tracking** (newspaper ad, Google, referral, walk-in) for marketing ROI

---

### 15. AI FEATURES
**What works well:**
- Question paper generation with Claude AI is genuinely innovative
- Performance report auto-generation saves hours of teacher time

**Suggestions:**
- Add **difficulty level selection** (Easy/Medium/Hard mix) for question papers
- Add **previous year paper analysis** — show which topics are frequently tested
- Add **AI-assisted report card comments** — teachers write 40 comments per class, AI can draft these
- Add **learning gap identification** — "Based on marks, these 5 students need extra help in Algebra"
- Add **parent communication drafts** — AI draft SMS/email for fee reminders, event announcements

---

### 16. ONLINE CLASSES
**What works well:**
- Session creation with Zoom/Meet/Teams links
- Attendance tracking for virtual sessions

**Suggestions:**
- Add **recording management** — auto-upload and categorize by subject/date
- Add **student engagement tracking** — who joined, how long they stayed
- Add **assignment submission** after class
- This feature may not be needed post-COVID — consider making it optional/hideable

---

### 17. CALENDAR & HOLIDAYS
**Suggestions:**
- Add **exam schedule** on calendar
- Add **event types** with color coding (Holiday=red, Exam=orange, PTM=blue, Sports Day=green)
- Add **recurring events** (weekly assembly, monthly test)
- Make calendar visible to parents — they need to plan around school schedule
- Add **academic planner** — term dates, exam windows, vacation periods at a glance

---

### 18. ALUMNI
**What works well:**
- Self-registration portal
- Admin verification workflow

**Suggestions:**
- This is a nice-to-have, not critical for day-to-day operations
- Focus resources on core features first
- Consider adding alumni donation tracking later

---

## BUGS FOUND (Summary)

| # | Severity | Bug | Location |
|---|----------|-----|----------|
| 1 | CRITICAL | No rate limiting on login endpoint | Auth |
| 2 | CRITICAL | Cross-tenant data leak possible in subjects PATCH and academic years PATCH/DELETE | API routes |
| 3 | HIGH | "Mark Paid" button on fees page is non-functional (no onClick) | Finance/Fees |
| 4 | HIGH | 12+ pages query staffProfile without tenantId filter | Multiple pages |
| 5 | MEDIUM | Duplicate MarksClient.tsx file | Marks module |
| 6 | MEDIUM | Raw HTML tables/inputs instead of shadcn components | Auth, Finance, Alumni |
| 7 | MEDIUM | Missing loading.tsx in most routes | All modules |
| 8 | MEDIUM | Missing error.tsx in most routes | All modules |
| 9 | MEDIUM | Parent profile page linked in nav but doesn't exist | Parent portal |
| 10 | LOW | Inconsistent heading colors (text-foreground vs text-gray-900) | 21 pages |
| 11 | LOW | 8 pages lack empty state handling | Various |
| 12 | LOW | No attendance finalization/lock mechanism visible | Attendance |

---

## TOP 10 PRIORITIES (If I Were Deploying This Next Month)

1. **Fix cross-tenant security vulnerabilities** — non-negotiable for multi-school SaaS
2. **Add rate limiting on login** — student safety concern
3. **Make "Mark Paid" button functional** — can't collect fees without this
4. **Add online fee payment for parents** — biggest parent ask in 2026
5. **Add student promotion (bulk class upgrade)** — year-end blocker, unusable without this
6. **Add period-wise attendance** — CBSE compliance requirement
7. **Add grade calculation (A1-E grading)** — report cards are incomplete without this
8. **Add parent-teacher messaging** — reduces phone call load by 70%
9. **Add SMS on absent** auto-trigger — parents expect real-time notification
10. **Add fee concession/scholarship management** — every school has this need

---

## WHAT'S IMPRESSIVE (Keep These)

- Multi-tenant architecture with tenant isolation — most school ERPs are single-school
- Audit log for marks — compliance-ready, shows maturity
- Leave application with live camera + signature — innovative anti-fraud measure
- AI question paper generation — genuine time saver for teachers
- UniqueID system — well-designed for Indian school context
- Public admission portal with QR — modern enrollment workflow
- 5-role RBAC — covers all school stakeholders
- Export functionality (CSV) — needed for government reporting

---

*"This platform has the bones of a great school ERP. The features list is more comprehensive than most products I've used. Focus on making the existing features bulletproof before adding more — a school administrator's nightmare is a feature that works 90% of the time."*
