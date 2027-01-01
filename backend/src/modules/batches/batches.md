# Module 05 — Batch & Class Management

- **Directory:** `backend/src/modules/batches/`
- **API Base Path:** `/api/v1/batches`
- **Status:** Complete (merged from duplicate folder, added batch teachers listing & atomic transfer endpoint)
- **Last Updated:** 2027-01-01

## 1. Overview
Manages academic years (single active year enforcement), classes (`courses`), subjects (`subjects`), course-subject & batch-subject mappings, classrooms (`rooms`), lecture room allocations, batches with live seat capacity (`v_enrollment_summary`), student allocation (concurrency-safe), student batch transfer, and teacher listings.

## 2. Folder Structure & File Responsibilities
| File | Responsibility |
| --- | --- |
| `routes.ts` | Registers 28 HTTP endpoints under `/api/v1/batches` |
| `service.ts` | Capacity guards, branch matching, protected removals, atomic allocation/transfer |
| `repository.ts` | Parameterized D1 SQL using conditional `INSERT ... SELECT` capacity locks |
| `schemas.ts` | Zod request/query validation schemas |
| `types.ts` | Domain/row types |
| `batches.md` | This documentation file |

## 3. Database Tables & Views Used
`batches`, `courses`, `subjects`, `course_subjects`, `batch_subjects`, `rooms`, `branches`, `academic_years`, `enrollments`, `student_transfers`, `lecture_schedules`, `teacher_assignments`, `teachers`, `users`, `students`, `audit_logs`, and view `v_enrollment_summary`.

## 4. Complete API Endpoint Table (28 endpoints)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/batches` | `ADMIN` | List batches with live seat counts |
| `POST` | `/api/v1/batches` | `ADMIN` | Create batch |
| `GET` | `/api/v1/batches/:batchId` | `ADMIN` | Get batch details & seat count |
| `PATCH` | `/api/v1/batches/:batchId` | `ADMIN` | Edit/archive batch (protected) |
| `GET` | `/api/v1/batches/courses` | `ADMIN` | List classes/courses |
| `POST` | `/api/v1/batches/courses` | `ADMIN` | Create course |
| `PATCH` | `/api/v1/batches/courses/:courseId` | `ADMIN` | Update course |
| `GET` | `/api/v1/batches/courses/:courseId/subjects` | `ADMIN` | List course subjects |
| `POST` | `/api/v1/batches/courses/:courseId/subjects` | `ADMIN` | Map subject to course |
| `DELETE` | `/api/v1/batches/courses/:courseId/subjects/:subjectId` | `ADMIN` | Unmap subject (protected if used in batch) |
| `GET` | `/api/v1/batches/subjects` | `ADMIN` | List subjects |
| `POST` | `/api/v1/batches/subjects` | `ADMIN` | Create subject |
| `PATCH` | `/api/v1/batches/subjects/:subjectId` | `ADMIN` | Update subject |
| `GET` | `/api/v1/batches/:batchId/subjects` | `ADMIN` | List batch subjects |
| `POST` | `/api/v1/batches/:batchId/subjects` | `ADMIN` | Add subject (must belong to course) |
| `DELETE` | `/api/v1/batches/:batchId/subjects/:subjectId` | `ADMIN` | Remove subject (protected if scheduled) |
| `GET` | `/api/v1/batches/rooms` | `ADMIN` | List classrooms |
| `POST` | `/api/v1/batches/rooms` | `ADMIN` | Create room (unique name per branch) |
| `PATCH` | `/api/v1/batches/rooms/:roomId` | `ADMIN` | Update room (capacity guarded) |
| `GET` | `/api/v1/batches/rooms/:roomId/allocations` | `ADMIN` | List lecture allocations in room |
| `POST` | `/api/v1/batches/rooms/:roomId/allocations` | `ADMIN` | Allocate room to lecture (branch/cap/time checked) |
| `GET` | `/api/v1/batches/:batchId/students` | `ADMIN` | List batch roster |
| `POST` | `/api/v1/batches/:batchId/students` | `ADMIN` | Atomic capacity-checked student allocation |
| `POST` | `/api/v1/batches/:batchId/students/:enrollmentId/transfer` | `ADMIN` | Atomic student transfer to another batch |
| `GET` | `/api/v1/batches/:batchId/teachers` | `ADMIN` | List assigned teachers & subjects for batch |
| `GET` | `/api/v1/batches/academic-years` | `ADMIN` | List academic years |
| `POST` | `/api/v1/batches/academic-years` | `ADMIN` | Create academic year (single active enforced) |
| `PATCH` | `/api/v1/batches/academic-years/:academicYearId` | `ADMIN` | Update/activate academic year |

## 5. Concurrency & Capacity Protection
- `createEnrollmentIfSeatAvailable` and `transferEnrollmentAtomic` enforce `(SELECT COUNT(*) FROM enrollments WHERE batch_id = ? AND status = 'active') < (SELECT capacity FROM batches WHERE id = ?)` inside a single SQLite `INSERT ... SELECT` statement.
- Example verified: capacity `60`, enrolled `55` → `available_seats = 5`. Concurrent race on capacity `2` with `3` requests → strictly `2` created (`201`), `1` rejected (`409`).

## 6. Registration Dependency & Test Results
- **Shared Route Registration Required:** `registerBatchesRoutes(router)` must be wired in `backend/src/index.ts`.
- **Executed Test Results:** **4/4 M05 tests PASSED** (duplicate room `409`, concurrent race cap=2, batch teachers listing, capacity=60 / 55 enrolled → 5 available).
