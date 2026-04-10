# Smoke Test Report
**Date:** 2026-04-10 00:26  
**Server:** http://localhost:3000

## Summary
| Metric | Count |
|---|---|
| Total Pages Tested | 41 |
| Passed (no 500) | 41 |
| Failed (500 error) | 0 |
| Pass Rate | 100% |

## Results

| Role | URL | HTTP Status | Notes | Result |
|---|---|---|---|---|
| PUBLIC | /login | 200 |  | PASS |
| PUBLIC | /forgot-password | 307 | redirects (expected for forgot-pw) | PASS |
| PUBLIC | /alumni/DPS | 200 |  | PASS |
| SA | /admin/dashboard | 200 |  | PASS |
| SA | /admin/tenants | 200 |  | PASS |
| SA | /admin/analytics | 200 |  | PASS |
| SA | /admin/billing | 200 |  | PASS |
| SA | /admin/subscription-logs | 200 |  | PASS |
| TA | /schools/DPS/dashboard | 200 |  | PASS |
| TA | /schools/DPS/students | 200 |  | PASS |
| TA | /schools/DPS/staff | 200 |  | PASS |
| TA | /schools/DPS/attendance | 200 |  | PASS |
| TA | /schools/DPS/marks | 200 |  | PASS |
| TA | /schools/DPS/timetable | 200 |  | PASS |
| TA | /schools/DPS/finance/fees | 200 |  | PASS |
| TA | /schools/DPS/leaves | 200 |  | PASS |
| TA | /schools/DPS/notifications | 200 |  | PASS |
| TA | /schools/DPS/online-classes | 200 |  | PASS |
| TA | /schools/DPS/ptm | 200 |  | PASS |
| TA | /schools/DPS/settings | 200 |  | PASS |
| TA | /schools/DPS/admissions | 200 |  | PASS |
| TA | /schools/DPS/academics/years | 200 |  | PASS |
| TA | /schools/DPS/academics/classes | 200 |  | PASS |
| TA | /schools/DPS/academics/subjects | 200 |  | PASS |
| TA | /schools/DPS/academics/exams | 200 |  | PASS |
| PROF | /schools/DPS/dashboard | 200 |  | PASS |
| PROF | /schools/DPS/attendance | 200 |  | PASS |
| PROF | /schools/DPS/marks | 200 |  | PASS |
| PROF | /schools/DPS/timetable | 200 |  | PASS |
| PROF | /schools/DPS/leaves | 200 |  | PASS |
| PROF | /schools/DPS/finance/salary | 200 |  | PASS |
| PROF | /schools/DPS/notifications | 200 |  | PASS |
| PROF | /schools/DPS/online-classes | 200 |  | PASS |
| PROF | /schools/DPS/ptm | 200 |  | PASS |
| PARENT | /schools/DPS/parent/dashboard | 200 |  | PASS |
| PARENT | /schools/DPS/parent/fees | 200 |  | PASS |
| PARENT | /schools/DPS/parent/notifications | 200 |  | PASS |
| PARENT | /schools/DPS/parent/online-classes | 200 |  | PASS |
| PARENT | /schools/DPS/parent/ptm | 200 |  | PASS |
| PARENT | /schools/DPS/parent/leaves | 200 |  | PASS |
| PARENT | /schools/DPS/parent/performance-reports | 200 |  | PASS |


## Legend
- **200** = Page loaded successfully
- **307** = Redirect (auth redirect or role redirect)  
- **500** = Server error (FAIL)
- **404** = Page not found
