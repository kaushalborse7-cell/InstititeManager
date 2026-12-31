# Institute Management System — Database Developer Guide

**Database:** Cloudflare D1 (SQLite) | **Environment:** education-erp-dev | **Architecture:** private single-institute ERP, optional branches | **Date:** 28 December 2026

This directory is the shared database contract for all four developers. It covers the 12 modules defined in the repository, including the workflow PDF. No Redis, Prisma or PostgreSQL server is required. Existing frontend components were not changed. The backend and Firebase, Razorpay, WhatsApp, worker scheduler, file uploads, and export implementations are still to be built.

## 1. What has changed

- Original migrations 001–003 and their seed files were retained verbatim. A stray trailing character in queries/003_get_permissions.sql was corrected.
- Migration 000 captures the institutes and branches tables already created manually. Migration 004 captures academic years as previously taught. Both use CREATE TABLE IF NOT EXISTS, so the demonstrated existing tables remain in place.
- Migrations 005–018 implement the remaining modules, report views and demo import history.
- Additive extension migrations **019–022** add backend-required columns/settings without altering 000–018 or breaking reporting views:
  - `019_attendance_extensions.sql` — leave document/decision metadata and default attendance rules settings.
  - `020_learning_management_extensions.sql` — soft-delete, syllabus links, attachment metadata, late/graded flags, doubt resolution metadata, and topic status/completion fields.
  - `021_examination_management_extensions.sql` — exam workflow/locking/rounding, subject schedule/room/weightage, paper access window & answer key, candidate eligibility, mark breakdown/exemption/retest, and grading rule metadata.
  - `022_communication_manual_dispatch.sql` — `manual_whatsapp_dispatches` table (strictly separating manual Click-to-Chat statuses from provider `notification_deliveries`), additive `notices`/`ptm_events`/`notification_templates` metadata columns, and default non-outbound communication settings (`country_code`, `result_include_marks`, `manual_whatsapp_enabled`, `fee_reminder_enabled`, `ptm_reminder_minutes_before`).
- The existing empty database/migrations/ files are retained as legacy placeholders. Do not put D1 work there.
- Root wrangler.jsonc includes the existing database ID and migrations_dir; scripts/setup-d1.ps1 adds a one-command workflow and does not deploy a Worker.
- The final D1 schema is single-institute; there is no institute_id on all operational tables. Only branches refer to institutes. Keep one default branch; the demo uses the first existing branch and does not add additional locations to an existing install.
- The schema preserves the initial finer-grained permission codes and adds the exact keys used in frontend/src/config/permissions.ts. Backend role names are lower-case; map to the existing frontend uppercase enumeration. Frontend access guards alone are not security.

## 2. Directory structure

```text
database/
├── README.md                  # this guide
├── migrations/                # old empty placeholders — ignore
└── d1/
    ├── migrations/            # numbered schema files, applied in order
    ├── seeds/                 # module-specific demo/default inserts
    ├── queries/               # read-only queries and verification
    ├── seed-guard.sql          # safety gate for one-time demo import
    ├── TABLE_CATALOG.md        # every table, column, type, FK
    ├── erd.mmd                 # full relationship diagram source
    ├── fixture-counts.json     # expected fresh demo record counts
    └── validation.json         # local test results
scripts/
└── setup-d1.ps1                # Windows PowerShell setup automation
wrangler.jsonc                  # DB binding; migration directory
```

## 3. Setup for the existing shared development database (Windows)

The user has already created education-erp-dev, installed Wrangler, and authenticated. Do not recreate this D1 database. Copy the completed project files into your local working copy or use the completed source ZIP as a separate working copy. Keep your .git folder, existing node_modules and any private local .env. Dependencies and Git history intentionally are not included in the downloadable source.

```powershell
npm ci
npx wrangler d1 list
npx wrangler d1 migrations list education-erp-dev --remote
```

Use npm ci only if using the new extracted project without installed dependencies. If already installed, skip it. Review/update npm dependencies and vulnerability audit independently before production; the original lockfile was not changed.

First take a backup/export or confirm a recoverable D1 Time Travel bookmark in Cloudflare. One maintainer runs migrations for the shared DB. Do not run simultaneous seed imports. The earlier SQL files were run manually, so D1 migration tracking may list 000–004 as unapplied; their CREATE IF NOT EXISTS statements let Wrangler record them without rebuilding existing manually created tables. If the live tables differ from the tutorial schema, stop and reconcile rather than deleting anything.

**Recommended: preview and test on local D1 first**:

```powershell
.\scripts\setup-d1.ps1 -SeedDemo
```

Default is local (Wrangler local database); local demo and remote database data are independent.

**Apply pending migrations to local D1** (required after pulling `019`–`022` to avoid `D1_ERROR: no such column` / missing table errors in Modules 07–11):

```powershell
npx wrangler d1 migrations apply DB --config wrangler.jsonc --persist-to .wrangler/state --local
```

**Apply to your shared D1 development database** (only after reviewing backup and the database name):

```powershell
.\scripts\setup-d1.ps1 -Remote -SeedDemo
```

The script asks you to type the exact database name, calls Wrangler's tracked migrations, then combines the seed files into one guarded SQL import. Accept Wrangler prompts only for the development database. Cloudflare may temporarily make D1 unavailable during large imports; coordinate with your team.

The demo guard rejects a second import, any existing nonempty new module table, unexpected existing accounts, Firebase-linked users, or incompatible role IDs. This is deliberate. It protects real/special data rather than merging assumptions or silently skipping conflicts. It supports the initial 9 tutorial users and the manually created institute/branches/year. If an import fails, inspect error and demo_seed_history; never delete records to force a seed. Remote file import failures should roll back the import; check live state before retrying.

**Schema only, no dummy records**:

```powershell
npx wrangler d1 migrations apply education-erp-dev --remote
```

This creates the tables/views, not real user accounts. Default and demo seeds are intentionally separate; use production-specific administrator, branch, permission and academic configuration before going live. Never use the demo import in production.

## 4. How to inspect data

```powershell
npx wrangler d1 execute education-erp-dev --remote --command="SELECT COUNT(*) AS total_students FROM students;"
npx wrangler d1 execute education-erp-dev --remote --command="SELECT * FROM v_fee_summary LIMIT 5;"
npx wrangler d1 execute education-erp-dev --remote --command="SELECT * FROM demo_seed_history;"
```

Use --command for displaying rows, --file for migrations/seeds and bulk data. Query files are readable examples and can be opened in the dashboard Console. Use bound parameters in application code, not interpolation of user inputs. Use the same folder and --local for local queries.

Expected counts for a clean fixture database (existing additional manual branches or non-fixture rows can change totals):

| Metric | Count |
|---|---:|
| Application tables (including demo history & manual dispatch) | 88 |
| Read-only views | 13 |
| Seeded rows | 25,594 |
| User accounts | 215 |
| Students | 200 |
| Teachers | 12 |
| Batches | 8 |
| Lectures | 480 |
| Attendance records | 12,000 |
| Examination marks | 800 |
| Fee installments | 800 |
| Homework submissions | 1,578 |
| Suppressed notification events | 1,295 |

Example financial totals: payable Rs 56,00,000; allocated net confirmed receipts Rs 34,25,000; outstanding Rs 21,75,000. This excludes non-allocated advances (none in the demo). Money is stored as integer paise. Seed rows include synthetic partial/failed payments, refunds, late/absent students, missing work, absent exam results and suppressed notifications. Placeholder storage keys are not actual files. Some integration, optional daily register and audit tables are intentionally empty.

## 5. Table structure and responsibilities

The complete searchable column-level schema is in [TABLE_CATALOG.md](d1/TABLE_CATALOG.md). The numbered groups are listed below in dependency order, not sidebar order. All core record identifiers are integers. A foreign key connects tables; do not duplicate facts or hand-edit status and derived totals in multiple tables. Use migrations to alter the schema.

### 000 — Institute and branches

| Table | Function |
|---|---|
| `institutes` | Single client institute identity and receipt branding reference. |
| `branches` | Locations of the one institute; use the first/default branch until scope is confirmed. |

### 001–003 — User identity and RBAC

| Table | Function |
|---|---|
| `roles` | Admin, teacher and student roles. |
| `users` | Authentication identity (Firebase UID), account profile and assigned role. |
| `permissions` | Canonical permission codes for application actions. |
| `role_permissions` | Many-to-many assignment of permissions to roles. |

### 004 — Academic years

| Table | Function |
|---|---|
| `academic_years` | Academic sessions and active-year configuration. |

### 005 institute settings and audit

| Table | Function |
|---|---|
| `institute_settings` | Configurable alert delays, thresholds and disabled outbound integrations. |
| `audit_logs` | Who changed a record, when and why; write from backend. |

### 006 courses subjects and batches

| Table | Function |
|---|---|
| `courses` | Coaching program or grade offered. |
| `subjects` | Reusable subject master. |
| `course_subjects` | Subjects included in each course. |
| `rooms` | Classroom name, branch and seating capacity. |
| `batches` | Course group for a branch and academic year. |
| `batch_subjects` | Subjects delivered within a batch. |

### 007 staff teachers and assignments

| Table | Function |
|---|---|
| `teachers` | Teacher-specific profile linked to a user. |
| `staff_profiles` | Staff employment/designation information linked to a user. |
| `teacher_assignments` | Teacher allocation to batch-subject combination. |
| `teacher_leaves` | Teacher leave period and approval state. |
| `teacher_availability` | Weekday availability windows. |

### 008 admissions students and enrollments

| Table | Function |
|---|---|
| `enquiries` | Prospective student and requested course/location. |
| `students` | Canonical academic student profile; linked to a login identity. |
| `guardians` | Parent contact, verified number and opt-in; no login required. |
| `student_guardians` | Student-to-guardian relationship with one designated primary contact. |
| `enrollments` | Student membership in a batch and historical start/end dates. |
| `enquiry_followups` | Calls, next dates and outcomes. |
| `demo_classes` | Demo lecture bookings. |
| `admissions` | Admission approval and conversion history. |
| `student_documents` | Private external file reference, not document bytes. |
| `student_transfers` | Historical link between old and new enrollments. |

### 009 timetable and calendar

| Table | Function |
|---|---|
| `academic_calendar` | Branch holiday and academic event calendar. |
| `lecture_schedules` | Teacher, batch subject, room and start/end time for lecture. |

### 010 attendance management

| Table | Function |
|---|---|
| `attendance_sessions` | Either lecture attendance or an optional standalone batch/day register. |
| `attendance_records` | One attendance status per session and enrolled student. |
| `student_leave_requests` | Leave dates and decisions. |
| `attendance_corrections` | Reasons and audit trail for record changes. |

### 011 fee management

| Table | Function |
|---|---|
| `fee_plans` | Course/year base fee template. |
| `student_fee_plans` | Student enrollment fee agreement with price snapshot. |
| `fee_concessions` | Approved scholarship or discount. |
| `fee_installments` | Due dates and payable amount in paise. |
| `payment_orders` | Razorpay order and status (mock IDs in seed). |
| `payments` | Payment amount, method, verified status and external reference. |
| `payment_allocations` | Confirmed payments applied to individual installments. |
| `refunds` | Linked reversal/adjustment against an allocation. |
| `fee_receipts` | Unique numbered receipt and optional PDF object key. |
| `fee_followups` | Recovery notes and promised payment dates. |
| `payment_webhook_events` | Idempotent payment event processing record. |

### 012 learning management

| Table | Function |
|---|---|
| `syllabus_chapters` | Chapters organized by subject. |
| `syllabus_topics` | Topics within each chapter. |
| `lesson_logs` | Lecture-topic completion and teaching notes. |
| `study_materials` | Published/draft material metadata, links or object keys. |
| `material_batches` | Audience allowed to access material. |
| `homework` | Assignment title, instructions, teacher, deadline and max marks. |
| `homework_submissions` | Attempts, submission timestamp, scores and feedback. |
| `doubts` | Student question tied to batch-subject. |
| `doubt_replies` | Teacher/student thread messages. |

### 013 examination management

| Table | Function |
|---|---|
| `exam_types` | Unit test, mock and final type master. |
| `examinations` | Exam assigned to a batch. |
| `exam_subjects` | Exam subject timing, max and passing marks. |
| `exam_candidates` | Enrolled students permitted to take the exam. |
| `exam_marks` | Student-level score or absent/pending status. |
| `result_publications` | Versioned release confirmation and scheduled release. |
| `marks_corrections` | Marks modification audit trail. |
| `grading_rules` | Configurable score ranges. |
| `question_bank` | Reusable teacher/subject questions. |
| `question_options` | Options for MCQ questions; protect correct answers before release. |
| `exam_question_papers` | Paper metadata/optional secure external file. |
| `exam_paper_questions` | Ordered questions and marks in paper. |

### 014 performance analysis

| Table | Function |
|---|---|
| `performance_rules` | Attendance/score threshold rules. |
| `performance_flags` | Actual review flags and measured value. |
| `student_interventions` | Teacher follow-up plan and outcome status. |
| `teacher_remarks` | Student-level academic remarks. |
| `student_goals` | Optional improvement goals and deadline. |

### 015 communication management

| Table | Function |
|---|---|
| `notices` | Draft/published announcement content. |
| `notice_recipients` | Target batches for notices. |
| `notification_templates` | Message template code, language and approval state. |
| `notification_events` | Durable scheduled event with source version and due time. |
| `notification_deliveries` | Per-recipient status, provider ID and attempts. |
| `whatsapp_accounts` | Provider business ID/number ID and enabled flag, not raw secrets. |
| `whatsapp_webhook_events` | Deduplicated delivery/reply webhook history. |
| `ptm_events` | Batch-level parent meeting event. |
| `ptm_slots` | Teacher meeting slot with start/end times. |
| `ptm_bookings` | Student/guardian booking with unique occupied slot. |
| `in_app_notifications` | User inbox and read timestamp. |

### 016 reports and analytics

| Table | Function |
|---|---|
| `saved_reports` | Optional user-specific report filters. |
| `report_exports` | Export request and private external object reference. |

### 018 — Demo seed tracking

| Table | Function |
|---|---|
| `demo_seed_history` | Internal marker to prevent reapplying the demonstration dataset. |


## 6. How the tables connect

Full relationship source: [erd.mmd](d1/erd.mmd) — open with a Mermaid-compatible VS Code extension. The simplified relationships below describe the shared workflow.

```mermaid
erDiagram
    INSTITUTES ||--o{ BRANCHES : has
    ROLES ||--o{ USERS : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : assigned
    USERS ||--o| STUDENTS : account
    USERS ||--o| TEACHERS : account
    ACADEMIC_YEARS ||--o{ BATCHES : defines
    COURSES ||--o{ COURSE_SUBJECTS : includes
    SUBJECTS ||--o{ COURSE_SUBJECTS : included
    COURSES ||--o{ BATCHES : offers
    BATCHES ||--o{ BATCH_SUBJECTS : offers
    TEACHERS ||--o{ TEACHER_ASSIGNMENTS : teaches
    BATCH_SUBJECTS ||--o{ TEACHER_ASSIGNMENTS : assigned
    STUDENTS ||--o{ ENROLLMENTS : registers
    BATCHES ||--o{ ENROLLMENTS : contains
    STUDENTS ||--o{ STUDENT_GUARDIANS : links
    GUARDIANS ||--o{ STUDENT_GUARDIANS : represents
    ENROLLMENTS ||--o{ ADMISSIONS : confirms
```

```mermaid
erDiagram
    ENROLLMENTS ||--o{ STUDENT_FEE_PLANS : agrees
    STUDENT_FEE_PLANS ||--o{ FEE_INSTALLMENTS : owes
    STUDENT_FEE_PLANS ||--o{ PAYMENTS : pays
    PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : credits
    FEE_INSTALLMENTS ||--o{ PAYMENT_ALLOCATIONS : receives
    PAYMENT_ALLOCATIONS ||--o{ REFUNDS : reverses
    BATCH_SUBJECTS ||--o{ LECTURE_SCHEDULES : schedules
    LECTURE_SCHEDULES ||--o| ATTENDANCE_SESSIONS : records
    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_RECORDS : includes
    ENROLLMENTS ||--o{ ATTENDANCE_RECORDS : has
    BATCH_SUBJECTS ||--o{ HOMEWORK : assigns
    HOMEWORK ||--o{ HOMEWORK_SUBMISSIONS : submitted
    ENROLLMENTS ||--o{ HOMEWORK_SUBMISSIONS : submits
    BATCHES ||--o{ EXAMINATIONS : takes
    EXAMINATIONS ||--o{ EXAM_SUBJECTS : contains
    EXAM_CANDIDATES ||--o{ EXAM_MARKS : earns
    EXAM_SUBJECTS ||--o{ EXAM_MARKS : records
    EXAM_SUBJECTS ||--o{ RESULT_PUBLICATIONS : publishes
    ENROLLMENTS ||--o{ NOTIFICATION_EVENTS : triggers
    NOTIFICATION_EVENTS ||--o{ NOTIFICATION_DELIVERIES : tracks
    GUARDIANS ||--o{ NOTIFICATION_DELIVERIES : receives
```

### Core workflows and data ownership

| Workflow | Reads | Writes |
|---|---|---|
| Admission | courses, branches, batches, users | enquiries, followups, demo bookings, students, guardians, enrollments, admissions |
| Academic year rollover | academic_years, enrollments | a new year/batch and enrollment; do not rewrite historical fees/results/attendance |
| Teacher assignment | teachers, batches, subjects | batch_subjects, teacher_assignments |
| Fee collection | fee agreement, installments | verified payment, allocations, issued receipt, notification event in same atomic unit |
| Attendance | teacher assignment, lecture, enrolled roster | session, records, correction log, versioned absence event |
| Homework | authorized batch-subject | assignment, attempt, review, feedback; latest submission is reported |
| Examination | candidates, question paper and subject | marks, corrections, publication version; 10-minute release delay |
| Performance | approved attendance, published marks, homework | flags, goals, remarks and interventions; never duplicate calculated scores |
| Communication | confirmed source events, verified recipient and consent | pending event, delivery log, PTM booking |
| Reports | authorized rows/views and filters | only saved reports and export jobs; reports do not own financial or score data |

## 7. Reporting views

| View | Function |
|---|---|
| v_installment_balance | Allocations less confirmed linked refunds; paid/partial/overdue/upcoming |
| v_fee_summary | Payable, net applied and outstanding by enrollment |
| v_monthly_collections | Confirmed receipts less confirmed refunds by month |
| v_student_attendance | Approved lecture attendance; late = attended, leave removed from denominator |
| v_batch_attendance | Weighted aggregate of student lecture attendance |
| v_daily_attendance | Optional separate daily register; do not add these rows to lecture denominator |
| v_exam_results | Latest published, due result version; absent separate from zero |
| v_exam_subject_summary | Pass/fail, absence and average by exam subject |
| v_homework_performance | Assigned work, latest attempt, overdue and late submissions |
| v_student_performance | Weighted published exam scores, lecture attendance and homework |
| v_notification_summary | Delivery status totals |
| v_enrollment_summary | Batch active enrollments and remaining configured seats |
| v_teacher_schedule | Lecture joins with teacher, room and batch |

Reports must be filtered by date, branch, course, batch, student and authorized role as applicable. Export only permitted rows. Views using date('now') follow SQLite UTC; backend must use Asia/Kolkata local dates explicitly for day-sensitive production reports.

## 8. Team collaboration and migrations

- The application has 12 module owners in the original frontend README. Team A: admissions, students, fees, staff, batches, scheduling. Team B: attendance, learning, examinations, performance, communication, reporting. Shared identity and academic masters require joint review before changes.
- Use a private repository, one migration author/reviewer per change, and Git pull requests. Never alter an already-applied migration; add the next numbered migration.
- Use the local D1 target while developing. Only one authorized maintainer applies reviewed migrations to shared development. Others pull the code; they do not each run the shared seed import.
- To grant dashboard access, invite individual developers through Cloudflare account Members with least privileges. Do not share account passwords, API keys, or provider tokens. Frontend developers normally need API access, not direct D1 write access.
- The DB binding name is DB. The database UUID identifies the database, not a password. The frontend must never access D1 directly. Never store secret values in VITE_* variables. Store local Worker secrets in ignored .dev.vars; store deployed secrets using Cloudflare's secret management.
- When the backend is implemented, verify Firebase ID tokens, map the UID to the users table, reject pending/inactive accounts, enforce permitted actions and row/assignment scope per endpoint. A student must never view another student's data; a teacher must only access assigned batches. Parent contacts are not users.
- D1 uses SQL prepared statements and atomic DB.batch for multi-step writes. Do not use manual BEGIN/COMMIT inside the Worker binding. Schemas include selected database integrity checks, but the backend must enforce active enrollment, teacher assignment, room and time overlaps, capacity, dates, fee snapshot totals, payment-state transitions, refund reconciliation, and audit rules. Restrict updates/deletes of confirmed financial records and published results; use tracked corrections/adjustments.
- Use integer paise for money, YYYY-MM-DD local calendar dates, and ISO-8601 UTC timestamps. Display timestamps in the institute's local timezone. Indexes cover common foreign key and filter paths.
- WhatsApp notifications: by default the absence delay is 15 minutes and result release delay is 10 minutes. Use notification_events source_version to invalidate stale jobs; a future scheduled Worker must recheck status, recipient, consent and due time before sending; no Redis required. Live phone numbers, payment secrets and provider calls are absent from this fixture. Outbound setting is off; demo notification events are suppressed.
- Optional daily attendance, question bank/MCQ definitions, exports, intervention plans and saved reports have schema support, not a working application feature. Implement and test their workflows in the backend before release.
- **Module 10 (Performance Analysis) data ownership:** Strictly read-only consumer of existing tables (`examinations`, `exam_subjects`, `exam_candidates`, `exam_marks`, `result_publications`, `grading_rules`, `attendance_sessions`, `attendance_records`, `homework`, `homework_submissions`, `performance_rules`, `student_goals`, `teacher_remarks`). No new migration (`022`) was required. Note: migration `021` defaults `grading_rules.is_passing` to `1` on existing rows, so the seeded `F (0–39%)` band has `is_passing=1`; Module 10 surfaces this warning via `gradingConfig` and evaluates pass/fail from authoritative `marks >= pass_marks`. Lecture and standalone daily attendance sessions are kept strictly separate to prevent double-counting.
- **Module 12 (Reports & Analytics) data ownership:** Read-only consumer across Modules 01–10; writes only to Module 12's existing `saved_reports` and `report_exports` tables (`016_reports_and_analytics.sql`). Zero new migrations required. Fee reports calculate strictly in integer paise with pre-aggregated allocation/refund CTEs (preventing multi-installment payment duplication) and `Asia/Kolkata` local dates for overdue aging buckets. `report_exports.object_key` remains `NULL` until private object storage (R2) is configured.

## 9. Validation and limitations

Local SQLite tests passed on both a fresh schema and a simulated existing database with the manually created institute, three branches, nine users and academic-year records. Tests cover foreign key integrity, data counts, fee totals, invalid scores, wrong-batch attendance, over-allocation, duplicate demo import, lecture/exam schedule consistency and all report views/query files. See [validation.json](d1/validation.json).

The exact live Cloudflare database has not been queried or changed by this package. No live migration/Worker/auth/payment/WhatsApp deployment has been performed. Test Wrangler local import and a controlled remote migration before any production use. The original root docs/.env.example contain legacy stack references; they do not configure an active PostgreSQL/Prisma backend (backend is a scaffold). This guide is the database source of truth.
