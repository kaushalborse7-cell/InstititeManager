# Institute Management System — Backend API

Cloudflare Workers + TypeScript + D1 (SQLite) backend for the Institute Management System.

## Folder Structure

```text
backend/
├── README.md
├── tsconfig.json
└── src/
    ├── index.ts                  # Worker entrypoint, GET /, GET /api/v1/health
    ├── core.ts                   # Router, JSON envelopes, Asia/Kolkata dates, auth/RBAC
    └── modules/
        ├── attendance/           # Module 07 — Attendance Management (17 endpoints)
        │   ├── routes.ts         # HTTP route bindings (/api/v1/attendance/...)
        │   ├── service.ts        # Business rules, RBAC scoping, window checks
        │   ├── repository.ts     # Parameterized D1 SQL & DB.batch writes
        │   └── schemas.ts        # Zod request/query validation
        ├── learning/             # Module 08 — Learning Management (37 endpoints)
        │   ├── routes.ts         # HTTP route bindings (/api/v1/lms/...)
        │   ├── service.ts        # Materials, homework, submissions, doubts, syllabus
        │   ├── repository.ts     # Parameterized D1 SQL & DB.batch writes
        │   ├── schemas.ts        # Zod request/query validation
        │   └── types.ts          # Learning DTOs & domain types
        └── examinations/         # Module 09 — Examination Management (24 endpoints)
            ├── routes.ts         # HTTP route bindings (/api/v1/exams/...)
            ├── service.ts        # Exams, papers, candidates, marks, results, workflow
            ├── repository.ts     # Parameterized D1 SQL & DB.batch writes
            ├── schemas.ts        # Zod request/query validation
            └── types.ts          # Examination DTOs & domain types
        └── performance/          # Module 10 — Performance Analysis (18 read-only endpoints)
            ├── routes.ts         # HTTP route bindings (/api/v1/performance/...)
            ├── service.ts        # Calculations, comparisons, trends, ranking, RBAC
            ├── repository.ts     # Parameterized read-only D1 queries (no Cartesian joins)
            ├── schemas.ts        # Zod filter, date, comparison & pagination validation
            └── types.ts          # Performance analytics DTOs & domain types
        └── reports/              # Module 12 — Reports & Analytics (36 endpoints + PDF/XLSX)
            ├── routes.ts         # HTTP route bindings (/api/v1/reports/...)
            ├── service.ts        # Fee/attendance/exam/academic/dashboard/export orchestration
            ├── repository.ts     # Parameterized D1 queries + saved_reports/report_exports
            ├── schemas.ts        # Zod filters, date presets, saved report & export schemas
            ├── types.ts          # Report, dashboard & export DTOs
            ├── pdf.ts            # Zero-dependency Workers-native PDF 1.4 generator
            └── excel.ts          # Zero-dependency Workers-native OpenXML (.xlsx) generator
        └── communication/        # Module 11 — Communication Management (53 endpoints, Manual WhatsApp)
            ├── routes.ts         # HTTP route bindings (/api/v1/communication/...)
            ├── service.ts        # RBAC, consent enforcement, notices, PTM, manual dispatch lifecycle
            ├── repository.ts     # Parameterized D1 SQL (manual_whatsapp_dispatches, PTM, notices, inbox)
            ├── schemas.ts        # Zod validation schemas for all 53 endpoints
            ├── types.ts          # Domain & DTO types
            ├── whatsapp.ts       # Pure phone normalization, masking & single-pass wa.me URL builder
            ├── templates.ts      # Safe literal {{var}} substitution & INR formatting
            └── scheduler.ts      # Due checks, source staleness revalidation & IST slot windows
```

## Running Locally

From `backend/`:

```powershell
cd backend
npm run dev
```

Or from the repository root (persisting local D1 state):

```powershell
npx wrangler dev backend/src/index.ts --config wrangler.jsonc --persist-to .wrangler/state --local --ip 127.0.0.1 --port 8787
```

Before running locally for the first time (or after pulling new migrations), apply pending local D1 migrations (`000`–`022`):

```powershell
npx wrangler d1 migrations apply DB --config wrangler.jsonc --persist-to .wrangler/state --local
```

The API will be available at `http://127.0.0.1:8787/`.

- Opening `http://127.0.0.1:8787/` returns service info and the full list of endpoints.
- Health check: `http://127.0.0.1:8787/api/v1/health`.

## Authentication Mode

- **Default (`AUTH_REQUIRED` not set or `false`)**: Firebase authentication is disabled so you can test all modules immediately. Requests default to user ID `1` (`ADMIN`), or you can impersonate any user by passing the `X-Dev-User-Id` header (e.g., `2` for Teacher, `5` for Student).
- **Firebase Mode (`AUTH_REQUIRED=true`)**: Verifies `Authorization: Bearer <Firebase ID Token>` against Google JWKS, maps `firebase_uid` to `users`, and rejects `pending`/`inactive` accounts.

## Quick Test Commands (PowerShell)

```powershell
# Root info
Invoke-RestMethod http://127.0.0.1:8787/

# Attendance rules (Admin)
Invoke-RestMethod http://127.0.0.1:8787/api/v1/attendance/rules

# List sessions as Teacher (user ID 2)
Invoke-RestMethod -Headers @{ "X-Dev-User-Id" = "2" } "http://127.0.0.1:8787/api/v1/attendance/sessions?limit=5"

# View session roster
Invoke-RestMethod http://127.0.0.1:8787/api/v1/attendance/sessions/1/roster

# View attendance register as Student (user ID 5)
Invoke-RestMethod -Headers @{ "X-Dev-User-Id" = "5" } "http://127.0.0.1:8787/api/v1/attendance/register?limit=5"

# List learning study materials (Module 08)
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/lms/materials?limit=5"

# List examination types and exams (Module 09)
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/exams/types"
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/exams?limit=5"

# Module 10 — Performance Analysis (Admin, Teacher, Student)
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/performance/students/1/overview"
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/performance/students/1/attendance-trends?period=monthly&attendanceMode=separate"
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/performance/batches/1/overview"
Invoke-RestMethod -Headers @{ "X-Dev-User-Id" = "2" } "http://127.0.0.1:8787/api/v1/performance/batches"
Invoke-RestMethod -Headers @{ "X-Dev-User-Id" = "5" } "http://127.0.0.1:8787/api/v1/performance/me"
```

## Module 10 — Performance Analysis (`/api/v1/performance`)

All 18 endpoints are **read-only (`GET`)** and consume existing published examination results, submitted non-future attendance sessions, homework submissions, grading/performance rules, goals, and remarks without creating new tables or migrations.

### Endpoints & Role Permissions

| Method | Endpoint | Allowed Roles | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/performance/me` | `STUDENT` | Authenticated student's own progress overview |
| GET | `/api/v1/performance/students` | `ADMIN`, `TEACHER` | Paginated, sortable, searchable student summary list |
| GET | `/api/v1/performance/students/:studentId/overview` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Student progress overview, goals & rule indicators |
| GET | `/api/v1/performance/students/:studentId/subjects` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Subject-wise performance & strongest/weakest subjects |
| GET | `/api/v1/performance/students/:studentId/subjects/:subjectId` | `ADMIN`, `TEACHER` (assigned), `STUDENT` (self) | Single subject drilldown with exam breakdown & attendance |
| GET | `/api/v1/performance/students/:studentId/comparisons` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Normalised exam comparisons (pp delta) |
| GET | `/api/v1/performance/students/:studentId/attendance-trends` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Daily/weekly/monthly trends (`lecture` & `daily` separate) |
| GET | `/api/v1/performance/students/:studentId/score-analysis` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Weighted %, mean %, median %, distributions, grading check |
| GET | `/api/v1/performance/students/:studentId/history` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Paginated chart-ready chronological history |
| GET | `/api/v1/performance/students/:studentId/progress-report` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Structured report JSON (hides staff indicators for students) |
| GET | `/api/v1/performance/batches` | `ADMIN`, `TEACHER` | Paginated authorized batch summary list |
| GET | `/api/v1/performance/batches/:batchId/overview` | `ADMIN`, `TEACHER` (assigned) | Batch overview, counts, scores, subjects & exams |
| GET | `/api/v1/performance/batches/:batchId/students` | `ADMIN`, `TEACHER` (assigned) | Paginated student rows with tie-aware competition ranking |
| GET | `/api/v1/performance/batches/:batchId/subjects` | `ADMIN`, `TEACHER` (assigned) | Batch subject-wise summary |
| GET | `/api/v1/performance/batches/:batchId/comparisons` | `ADMIN`, `TEACHER` (assigned) | Batch exam comparison |
| GET | `/api/v1/performance/batches/:batchId/attendance-trends` | `ADMIN`, `TEACHER` (assigned) | Batch daily/weekly/monthly attendance trends |
| GET | `/api/v1/performance/batches/:batchId/score-analysis` | `ADMIN`, `TEACHER` (assigned) | Batch score analysis & distributions |
| GET | `/api/v1/performance/batches/:batchId/progress-report` | `ADMIN`, `TEACHER` (assigned) | Structured batch progress report JSON |

### Key Calculation Rules
- **Published exams only:** Latest `result_publications` version per `exam_subject_id` where `status = 'published'` and `release_at <= nowUtcIso()`; cancelled exams excluded.
- **Weighted vs arithmetic mean:** `weightedOverallPercent = sum(marks * weightage) / sum(max_marks * weightage) * 100`; `arithmeticMeanPercent` averages individual normalised subject percentages; `medianPercent` uses sorted scored percentages.
- **Absent / exempted / pending:** `absent` counts as fail (never `0` marks); `exempted` and `pending` are excluded from scored averages.
- **Grading config safeguard:** Detects misconfigurations such as migration `021`'s default `is_passing = 1` on grade `F`, returns `gradingConfig: { isConsistent: false, warnings }`, and uses authoritative `marks >= pass_marks` for pass/fail counts.
- **Attendance separation:** `lecture` and standalone `daily` sessions are returned in separate buckets to avoid double-counting. `late` counts as attended; `leave` is excluded from denominator; `0` eligible sessions returns `null`.
- **Supported filters:** `enrollmentId`, `batchId`, `subjectId`, `examId`, `compareExamId`, `examTypeId`, `academicYearId`, `dateFrom` / `dateTo` (`YYYY-MM-DD`), `period` (`daily|weekly|monthly`), `attendanceMode` (`lecture|daily|separate`), `entryType` (`all|examination|attendance|homework`), `search`, `page`, `limit` (max `100`), `sortBy`, `sortOrder`.

# Quick verification commands above remain valid alongside:
# Module 12 — Reports & Analytics
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/reports/fees/collections/summary"
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/reports/fees/outstanding/aging"
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/reports/dashboard/admin"
Invoke-WebRequest -Method POST -Uri "http://127.0.0.1:8787/api/v1/reports/exports" -ContentType "application/json" -Body '{"reportKey":"fee-collection","format":"pdf","filters":{}}' -OutFile "Fee-Collection.pdf"
```

## Module 12 — Reports & Analytics (`/api/v1/reports`)

36 endpoints covering Fee Collections, Outstanding Fees & Aging, Attendance Reports, Examination Reports, Academic/Homework/Syllabus Reports, Student/Batch/Teacher Reports, Role Dashboards, Saved Reports CRUD (`saved_reports`), and genuine immediate binary **PDF (`.pdf`)** & **Excel (`.xlsx`)** exports (`report_exports`).

- **Zero-dependency Worker-native exports:** `pdf.ts` generates A4 PDF 1.4 documents (multi-page, repeated headers, summary cards, totals, page numbers, institute footer; currency rendered as `Rs. X,XX,XXX.XX` for safe Type 1 Helvetica encoding). `excel.ts` generates ECMA-376 OpenXML `.xlsx` workbooks (`Summary`, `Detailed Records`, `Applied Filters`, bold green headers, auto-filter, frozen row, numeric/currency/percent formats, formula-injection neutralization).
- **Financial accuracy:** All monetary values stay in **integer paise** (`netCollectionPaise = grossConfirmedPaise - confirmedRefundPaise`), pending/failed transactions excluded, allocations pre-aggregated per payment (zero duplication), discounts never double-deducted.
- **Export limits & storage:** Immediate binary downloads with `MAX_EXPORT_ROWS = 5000` (returns `413 EXPORT_LIMIT_EXCEEDED` instead of truncating). Persistent R2 storage is not configured, so `report_exports.object_key` is `null` and `downloadAvailable` is `false`.
- **RBAC:** `ADMIN` accesses all fee/teacher/admin dashboard reports; `TEACHER` accesses assigned academic/batch/student/own-teacher reports (never financial totals); `STUDENT` accesses own progress, published exams, attendance, own fee summary, and student dashboard.

## Module 11 — Communication Management (`/api/v1/communication`)

53 endpoints implementing **manual WhatsApp Click-to-Chat ONLY** (`https://wa.me/<digits>?text=<encoded>`), notices & batch broadcast queues with sibling deduplication, safe `{{placeholder}}` templates, read-only attendance/result alert views, fee reminder queuing (`ADMIN` only), PTM events/slot generation/conflict checks/bookings, manual due reminders, unified history, and in-app notification inbox.

- **Manual vs Provider Status Separation:** Uses additive `manual_whatsapp_dispatches` table (migration `022_communication_manual_dispatch.sql`). Provider-oriented `notification_deliveries` statuses are never faked for manual clicks; `deliveryStatus` is always `null` for manual dispatches.
- **Privacy & Consent Enforcement:** Resolves strictly `student_guardians.is_primary = 1`, checks `phone`, `whatsapp_opt_in = 1`, and `verified_at` (no silent fallback). Raw phone numbers and full `wa.me` URLs are never stored in D1 or audit logs; `/preview` and `/whatsapp-link` responses include `Cache-Control: no-store`.
- **RBAC:** `ADMIN` full access; `TEACHER` assigned batches only (no fees, no template writes, no institute-wide notices); `STUDENT` own inbox, published notices, and own PTM events/bookings only.

```powershell
# Quick Module 11 check
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/communication/summary"
```

```powershell
# PowerShell snippet marker retained for readability
```

## Typecheck

```powershell
npx tsc -p backend/tsconfig.json --noEmit
```
