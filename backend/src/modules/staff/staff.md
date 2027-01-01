# Module 04 — Staff & Teacher Management

- **Directory:** `backend/src/modules/staff/`
- **API Base Path:** `/api/v1/staff`
- **Status:** Complete (merged from duplicate folder, hardened atomic leave approval + schedule-check endpoint)
- **Last Updated:** 2027-01-01

## 1. Overview
Manages teacher profiles, staff employment records, subject and batch assignments, leave applications/approvals, weekly availability windows, schedule availability verification, and safe teacher-role permission management using the existing `roles` / `permissions` / `role_permissions` tables.

## 2. Folder Structure & File Responsibilities
| File | Responsibility |
| --- | --- |
| `routes.ts` | Registers 25 HTTP endpoints under `/api/v1/staff` |
| `service.ts` | RBAC, permission escalation allowlist (`teacherAssignablePermissions`), leave overlap checks, schedule check |
| `repository.ts` | Parameterized D1 SQL, atomic leave approval guard, audit logging |
| `schemas.ts` | Zod schemas for teachers, profiles, assignments, leaves, availability, access |
| `types.ts` | Staff/teacher domain types |
| `staff.md` | This documentation file |

## 3. Database Tables Used
`teachers`, `staff_profiles`, `teacher_assignments`, `teacher_leaves`, `teacher_availability`, `users`, `roles`, `permissions`, `role_permissions`, `batches`, `batch_subjects`, `subjects`, `lecture_schedules`, `audit_logs`.

## 4. Complete API Endpoint Table (25 endpoints)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/staff/teachers` | `ADMIN`, `TEACHER` (self) | List teachers |
| `POST` | `/api/v1/staff/teachers` | `ADMIN` | Create teacher profile |
| `GET` | `/api/v1/staff/teachers/:teacherId` | `ADMIN`, `TEACHER` (self) | Teacher details |
| `PATCH` | `/api/v1/staff/teachers/:teacherId` | `ADMIN` | Update employee code |
| `GET` | `/api/v1/staff/profiles` | `ADMIN`, `TEACHER` (self) | List staff profiles |
| `POST` | `/api/v1/staff/profiles` | `ADMIN` | Create staff profile |
| `GET` | `/api/v1/staff/profiles/:profileId` | `ADMIN`, `TEACHER` (self) | Staff profile details |
| `PATCH` | `/api/v1/staff/profiles/:profileId` | `ADMIN` | Update staff profile / active status |
| `GET` | `/api/v1/staff/teachers/:teacherId/subject-assignments` | `ADMIN`, `TEACHER` (self) | List subject assignments |
| `POST` | `/api/v1/staff/teachers/:teacherId/subject-assignments` | `ADMIN` | Assign batch-subject |
| `DELETE` | `/api/v1/staff/teachers/:teacherId/subject-assignments/:assignmentId` | `ADMIN` | Remove subject assignment |
| `GET` | `/api/v1/staff/teachers/:teacherId/batch-assignments` | `ADMIN`, `TEACHER` (self) | List batch assignments |
| `POST` | `/api/v1/staff/teachers/:teacherId/batch-assignments` | `ADMIN` | Assign multiple subjects in active batch |
| `GET` | `/api/v1/staff/leaves` | `ADMIN`, `TEACHER` (self) | List leave requests |
| `POST` | `/api/v1/staff/leaves` | `ADMIN`, `TEACHER` (self) | Apply leave (overlap checked) |
| `PATCH` | `/api/v1/staff/leaves/:leaveId/decision` | `ADMIN` | Atomic approve/reject (blocks overlapping approved leaves) |
| `GET` | `/api/v1/staff/teachers/:teacherId/availability` | `ADMIN`, `TEACHER` (self) | List weekday availability windows |
| `GET` | `/api/v1/staff/teachers/:teacherId/schedule-check` | `ADMIN`, `TEACHER` (self) | Check availability + leave + lectures for date/time |
| `POST` | `/api/v1/staff/teachers/:teacherId/availability` | `ADMIN`, `TEACHER` (self) | Add non-overlapping availability window |
| `DELETE` | `/api/v1/staff/teachers/:teacherId/availability/:availabilityId` | `ADMIN`, `TEACHER` (self) | Delete availability window |
| `GET` | `/api/v1/staff/access/roles` | `ADMIN` | List roles |
| `GET` | `/api/v1/staff/access/permissions` | `ADMIN` | List permissions + assignability flags |
| `POST` | `/api/v1/staff/access/teacher-permissions` | `ADMIN` | Grant allowlisted teacher permission |
| `DELETE` | `/api/v1/staff/access/teacher-permissions/:permissionCode` | `ADMIN` | Revoke teacher permission (`dashboard.view` protected) |
| `PATCH` | `/api/v1/staff/access/users/:userId` | `ADMIN` | Update staff account access status (blocks self-change) |

## 5. Key Business Rules & Fixes Applied
- Prevents permission escalation (`fees.manage`, `staff.manage`, `settings.institute` rejected with `400 PERMISSION_NOT_ASSIGNABLE`).
- Atomic `UPDATE ... WHERE status = 'pending' AND NOT EXISTS (...)` prevents race-condition overlapping approved leaves.
- Added `GET /teachers/:teacherId/schedule-check` returning `isSchedulable`, `onApprovedLeave`, `availableWindowMatched`, and `conflictingLectures`.

## 6. Registration Dependency & Test Results
- **Shared Route Registration Required:** `registerStaffRoutes(router)` must be wired in `backend/src/index.ts`.
- **Executed Test Results:** **2/2 M04 tests PASSED** (permission escalation blocked `400`, availability + leave approve + overlap rejection `409` + schedule check).
