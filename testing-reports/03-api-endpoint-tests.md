# API Endpoint Test Report
**Date:** 2026-04-10 00:28  
**Server:** http://localhost:3000

## Summary
| Metric | Count |
|---|---|
| Total Endpoints Tested | 39 |
| Passed | 39 |
| Failed (500) | 0 |
| Pass Rate | 100% |

## Results

| Endpoint | Method | Auth | Status | Valid JSON | Error | Result |
|---|---|---|---|---|---|---|
| /api/public/school-info/DPS | GET | PUBLIC | 000{"name":"Delhi Public School (Demo)","schoolCode":"DPS","slug":"demo-school"}200 | No |  | PASS |
| /api/public/admission | POST | PUBLIC | 000{"error":"Required fields: schoolCode, studentName, targetClass, parentName, parentPhone"}400 | No |  | PASS |
| /api/v1/auth/google-enabled | GET | PUBLIC | 000{"enabled":false}200 | No |  | PASS |
| /api/v1/admin/tenants | GET | SA | 307 | No |  | PASS |
| /api/v1/admin/subscription-logs | GET | SA | 307 | No |  | PASS |
| /api/v1/students | GET | TA | 307 | No |  | PASS |
| /api/v1/staff | GET | TA | 307 | No |  | PASS |
| /api/v1/academics/classes | GET | TA | 307 | No |  | PASS |
| /api/v1/academics/sections | GET | TA | 307 | No |  | PASS |
| /api/v1/academics/subjects | GET | TA | 307 | No |  | PASS |
| /api/v1/academics/years | GET | TA | 307 | No |  | PASS |
| /api/v1/academics/branches | GET | TA | 307 | No |  | PASS |
| /api/v1/academics/subject-assignments | GET | TA | 307 | No |  | PASS |
| /api/v1/attendance | GET | TA | 307 | No |  | PASS |
| /api/v1/marks | GET | TA | 307 | No |  | PASS |
| /api/v1/fees | GET | TA | 307 | No |  | PASS |
| /api/v1/leaves | GET | TA | 307 | No |  | PASS |
| /api/v1/notifications | GET | TA | 307 | No |  | PASS |
| /api/v1/notifications/unread-count | GET | TA | 307 | No |  | PASS |
| /api/v1/online-classes | GET | TA | 307 | No |  | PASS |
| /api/v1/ptm | GET | TA | 307 | No |  | PASS |
| /api/v1/exams | GET | TA | 307 | No |  | PASS |
| /api/v1/timetable | GET | TA | 307 | No |  | PASS |
| /api/v1/admissions | GET | TA | 307 | No |  | PASS |
| /api/v1/holidays | GET | TA | 307 | No |  | PASS |
| /api/v1/calendar | GET | TA | 307 | No |  | PASS |
| /api/v1/certificates | GET | TA | 307 | No |  | PASS |
| /api/v1/hiring | GET | TA | 307 | No |  | PASS |
| /api/v1/salary | GET | TA | 307 | No |  | PASS |
| /api/v1/syllabus | GET | TA | 307 | No |  | PASS |
| /api/v1/question-papers | GET | TA | 307 | No |  | PASS |
| /api/v1/performance-reports | GET | TA | 307 | No |  | PASS |
| /api/v1/qr-codes | GET | TA | 307 | No |  | PASS |
| /api/v1/branches | GET | TA | 307 | No |  | PASS |
| /api/v1/alumni | GET | TA | 307 | No |  | PASS |
| /api/v1/students | POST | TA | 307 | No |  | PASS |
| /api/v1/staff | POST | TA | 307 | No |  | PASS |
| /api/v1/leaves | POST | TA | 307 | No |  | PASS |
| /api/v1/notifications | POST | TA | 307 | No |  | PASS |


## Notes
- **200** = Success with data
- **400** = Validation error (expected for empty POST)
- **401** = Unauthorized (expected without auth)
- **404** = Not found
- **500** = Server crash (FAIL)
