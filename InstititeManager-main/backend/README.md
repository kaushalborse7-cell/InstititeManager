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
        ├── admissions/
        ├── attendance/
        ├── examinations/
        ├── learning/
        ├── students/
        ├── fees/
        ├── staff/
            ├── routes.ts         # HTTP route bindings (/api/v1/staff/...)
            ├── service.ts        # Staff, assignment, leave, and access rules
            ├── repository.ts     # Parameterized D1 SQL & atomic DB.batch writes
            ├── schemas.ts        # Zod request/query validation
            ├── types.ts          # Staff and teacher domain types
        └── batches/
            ├── routes.ts         # HTTP route bindings (/api/v1/batches/...)
            ├── service.ts        # Batch, class, subject, room, and year rules
            ├── repository.ts     # D1 queries for academic and allocation data
            ├── schemas.ts        # Zod request/query validation
            └── types.ts          # Batch, roster, room, and year rows
```

The other modules follow the same `routes.ts`, `service.ts`, `repository.ts`,
and `schemas.ts` convention; modules with domain row types also include
`types.ts`.

## Batch & Class Management API

The batches module uses the existing course, subject, classroom, batch,
academic-year, enrollment, and lecture-schedule tables from migrations `004`,
`006`, `008`, and `009`, plus the existing `v_enrollment_summary` view. It does
not add a migration.

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/v1/batches` | List batches with seat counts or create a batch |
| GET/PATCH | `/api/v1/batches/:batchId` | Read/update batch name, capacity, or active/archive status |
| GET/POST | `/api/v1/batches/courses` | List/create class or course master records |
| PATCH | `/api/v1/batches/courses/:courseId` | Update a class/course |
| GET/POST | `/api/v1/batches/courses/:courseId/subjects` | List/add subjects to a course |
| DELETE | `/api/v1/batches/courses/:courseId/subjects/:subjectId` | Remove a course subject not used by a batch |
| GET/POST | `/api/v1/batches/subjects` | List/create subject master records |
| PATCH | `/api/v1/batches/subjects/:subjectId` | Update a subject |
| GET/POST | `/api/v1/batches/:batchId/subjects` | List/add subjects assigned to a batch |
| DELETE | `/api/v1/batches/:batchId/subjects/:subjectId` | Remove a batch subject with no lecture schedules |
| GET/POST | `/api/v1/batches/rooms` | List/create branch classrooms and seating capacities |
| PATCH | `/api/v1/batches/rooms/:roomId` | Rename a classroom or update its capacity |
| GET/POST | `/api/v1/batches/rooms/:roomId/allocations` | List room schedule or allocate it to a scheduled lecture |
| GET/POST | `/api/v1/batches/:batchId/students` | List the roster or allocate an active student |
| GET/POST | `/api/v1/batches/academic-years` | List/create academic years |
| PATCH | `/api/v1/batches/academic-years/:academicYearId` | Update year metadata or activate/close it |

All batch management routes are admin-only. Batch capacity cannot be lowered
below its active roster or below an already assigned scheduled-room capacity.
Room allocation targets a `lecture_schedules` row because the D1 model stores a
room on each lecture, not as a permanent batch field; the API checks branch,
seating capacity, and time overlap. Academic-year activation closes any
previous active year in the same D1 batch operation.

Student allocation writes a canonical `enrollments` row; roster and available
seat counts are derived from those rows, not copied into batches. Admissions
also exposes enrollment workflows, so both APIs use the same enrollment data.
Historical enrollment rows are retained rather than deleted.

## Fee Management API

The fees module uses the existing D1 fee tables and reporting views from
`database/d1/migrations/011_fee_management.sql` and
`database/d1/migrations/017_reporting_views.sql`. Monetary values in API
requests and responses are integer paise.

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/v1/fees/structures` | List/create course and academic-year fee templates |
| PATCH | `/api/v1/fees/structures/:structureId` | Update a template; existing student snapshots stay unchanged |
| GET/POST | `/api/v1/fees/plans` | List/assign a template to an active enrollment |
| GET/POST | `/api/v1/fees/plans/:planId/installments` | Read or create the complete installment schedule |
| GET/POST | `/api/v1/fees/plans/:planId/discounts` | Read/add approved concessions |
| GET/POST | `/api/v1/fees/payments` | View history or record a manual collection |
| GET | `/api/v1/fees/payments/:paymentId` | View payment, allocations, and receipt number |
| GET/POST | `/api/v1/fees/payments/:paymentId/receipt` | Read receipt metadata or explicitly generate it (admin) |
| GET | `/api/v1/fees/outstanding` | List outstanding fee-plan balances |
| GET/POST | `/api/v1/fees/followups` | List/create recovery follow-ups |
| PATCH | `/api/v1/fees/followups/:followupId` | Update recovery notes, promise date, or state |
| GET/POST | `/api/v1/fees/reminders` | List/schedule consent-checked WhatsApp reminder events |

Fee structures and all mutations are admin-only. Student accounts can read
only their own plans, installments, discounts, payments, receipts, outstanding
dues, follow-ups, and reminders. Discounts must be applied before installments
are scheduled; the installment schedule must equal the fee snapshot less
concessions. Confirmed payments, allocations, and receipt metadata are written
in one D1 batch, and payment history is not edited in place.

Payment collection currently supports admin-recorded cash, UPI, bank, and
cheque payments. Razorpay/webhook verification is not implemented here, so the
API does not accept or confirm gateway payments. Receipts create database
metadata only; PDF generation requires an object-storage binding. Reminder
requests enqueue notification events only; the Communication module owns
delivery and rechecks guardian consent. When `WHATSAPP_OUTBOUND_ENABLED` is not
`true`, new reminder events are stored as suppressed, and no message is sent.

## Staff & Teacher Management API

The staff module uses the existing tables in
`database/d1/migrations/007_staff_teachers_and_assignments.sql`, the shared
user/role tables, and the course/batch/subject tables. User accounts must
already exist before a teacher or staff profile can be linked.

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/api/v1/staff/teachers` | List or create teacher profiles |
| GET/PATCH | `/api/v1/staff/teachers/:teacherId` | Read or update a teacher employee code |
| GET/POST | `/api/v1/staff/profiles` | List or create staff employment profiles |
| GET/PATCH | `/api/v1/staff/profiles/:profileId` | Read or update staff information |
| GET/POST | `/api/v1/staff/teachers/:teacherId/subject-assignments` | List/add teacher-to-subject assignments |
| DELETE | `/api/v1/staff/teachers/:teacherId/subject-assignments/:assignmentId` | Remove a subject assignment |
| GET/POST | `/api/v1/staff/teachers/:teacherId/batch-assignments` | List/assign subjects for a batch |
| GET/POST | `/api/v1/staff/leaves` | List or submit teacher leave requests |
| PATCH | `/api/v1/staff/leaves/:leaveId/decision` | Approve or reject a pending leave (admin) |
| GET/POST | `/api/v1/staff/teachers/:teacherId/availability` | Read/add weekly availability windows |
| DELETE | `/api/v1/staff/teachers/:teacherId/availability/:availabilityId` | Remove an availability window |
| GET | `/api/v1/staff/access/roles` | List configured roles |
| GET | `/api/v1/staff/access/permissions` | List permissions and teacher-role grants |
| POST | `/api/v1/staff/access/teacher-permissions` | Grant an allowlisted teacher-role permission |
| DELETE | `/api/v1/staff/access/teacher-permissions/:permissionCode` | Revoke an allowlisted teacher-role permission |
| PATCH | `/api/v1/staff/access/users/:userId` | Change a staff account's active/inactive/pending state |

Admins can manage staff records and assignments. Teachers can view their own
profiles, assignments, leaves, and availability, submit their own leave
requests, and edit their own availability. Leave decisions, assignment
changes, staff account changes, and permission changes are admin-only.
Overlapping leave periods and weekly availability windows are rejected.

The D1 permission model grants permissions to roles, not individual employees.
The access API only changes allowlisted grants for the teacher role and never
changes administrator grants. These database grants are not yet consumed by
the shared `requireRole` middleware, so existing backend endpoint authorization
continues to be role-based.

## Student Management API

The student module uses the existing D1 tables defined in
`database/d1/migrations/008_admissions_students_and_enrollments.sql` and the
shared users and audit tables. New student accounts and initial profiles are
created through the admissions registration workflow; this module manages
those profiles afterward.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/students` | Admin-only, paginated student list with search/status/batch filters |
| GET | `/api/v1/students/me` | Signed-in student's own profile |
| GET | `/api/v1/students/:studentId` | Student profile, guardians, academic records, documents |
| PATCH | `/api/v1/students/:studentId/profile` | Update personal and school/board information (admin) |
| GET/PATCH | `/api/v1/students/:studentId/login` | Read or change login account status |
| GET | `/api/v1/students/:studentId/academics` | Enrollment, batch, course, branch, and year history |
| GET/POST | `/api/v1/students/:studentId/guardians` | List/add guardian contacts |
| PATCH | `/api/v1/students/:studentId/guardians/:guardianId` | Update a linked guardian/contact |
| GET/POST | `/api/v1/students/:studentId/documents` | List/add private storage object references |
| DELETE | `/api/v1/students/documents/:documentId` | Remove a document reference (optional `reason` query) |
| PATCH | `/api/v1/students/:studentId/status` | Change academic student status |
| GET | `/api/v1/students/:studentId/history` | Paginated audit, admission, enrollment, and transfer history |

Student users can read only their own profile, guardians, documents, and
history. Student-list access and all changes are admin-only. The first guardian
added becomes the primary contact unless another guardian is explicitly marked
primary; only one primary contact is maintained. WhatsApp opt-in remains false
by default and requires both a phone number and a verification timestamp before
it can be enabled. A primary number is a contact selection, not consent to send
messages.

## Running Locally

From `backend/`:

```powershell
cd backend
npm run dev
```

Or from the repository root:

```powershell
npx wrangler dev backend/src/index.ts --local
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
```

## Typecheck

```powershell
npx tsc -p backend/tsconfig.json --noEmit
```
