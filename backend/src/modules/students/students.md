# Module 02 — Student Management

- **Directory:** `backend/src/modules/students/`
- **API Base Path:** `/api/v1/students`
- **Status:** Complete (merged from duplicate folder, upgraded, verified against D1 schema `000–021`)
- **Last Updated:** 2027-01-01

## 1. Overview
Provides canonical student profile management, personal & academic information, login status management (via existing `users` auth table), multiple guardian contacts with a single primary WhatsApp notification contact, document metadata management, batch assignment/transfer, non-destructive withdrawal, and unified student history.

## 2. Complete Feature List
- Student profiles (`GET /`, `GET /me`, `GET /:studentId`, `PATCH /:studentId/profile`)
- Search, status/loginStatus/batchId/academicYearId filtering, and sorting (`id`, `name`, `admissionNumber`, `status`)
- Student login lifecycle (`GET/PATCH /:studentId/login`)
- Academic records view (`GET /:studentId/academics`)
- Guardian contact management (multiple guardians, single primary WhatsApp contact, duplicate `name + phone` prevention)
- Student documents (`GET/POST /:studentId/documents`, `DELETE /documents/:documentId`)
- Status updates (`PATCH /:studentId/status`: `active`/`inactive`/`graduated`)
- Batch assignment (`POST /:studentId/enrollments`) — atomic seat-checked
- Batch transfer (`POST /:studentId/enrollments/:enrollmentId/transfer`) — preserves old enrollment + `student_transfers`
- Student withdrawal (`POST /:studentId/withdraw`) — closes active enrollments, optionally deactivates login, **preserves all historical attendance, fee, and exam records**
- Unified history (`GET /:studentId/history` across `audit_logs`, `enrollments`, `admissions`, `student_transfers`)

## 3. Folder Structure & File Responsibilities
| File | Responsibility |
| --- | --- |
| `routes.ts` | Registers 18 HTTP endpoints under `/api/v1/students` |
| `service.ts` | Business rules, self-access RBAC (`assertSelfAccess`), duplicate guardian check |
| `repository.ts` | Parameterized D1 SQL queries, atomic batch assign/transfer/withdraw |
| `schemas.ts` | Zod schemas for queries, profile, login, status, guardians, documents, enrollments, transfer, withdrawal |
| `types.ts` | Student domain & DTO types |
| `students.md` | This documentation file |

## 4. Database Tables Used
`students`, `users`, `guardians`, `student_guardians`, `student_documents`, `enrollments`, `student_transfers`, `admissions`, `batches`, `courses`, `branches`, `academic_years`, `audit_logs`, and view `v_enrollment_summary`.

## 5. Complete API Endpoint Table (18 endpoints)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/students/me` | `STUDENT` | Authenticated student's own profile |
| `GET` | `/api/v1/students` | `ADMIN` | List/search/filter/sort students |
| `GET` | `/api/v1/students/:studentId` | `ADMIN`, `STUDENT` (self) | Full student profile dossier |
| `PATCH` | `/api/v1/students/:studentId/profile` | `ADMIN` | Update personal/school/board fields |
| `GET` | `/api/v1/students/:studentId/login` | `ADMIN`, `STUDENT` (self) | Login status & metadata |
| `PATCH` | `/api/v1/students/:studentId/login` | `ADMIN` | Activate/pending/deactivate login |
| `GET` | `/api/v1/students/:studentId/academics` | `ADMIN`, `STUDENT` (self) | Enrollment & academic year history |
| `GET` | `/api/v1/students/:studentId/guardians` | `ADMIN`, `STUDENT` (self) | Guardians + primary WhatsApp contact |
| `POST` | `/api/v1/students/:studentId/guardians` | `ADMIN` | Add guardian (duplicate check) |
| `PATCH` | `/api/v1/students/:studentId/guardians/:guardianId` | `ADMIN` | Update guardian / swap primary |
| `GET` | `/api/v1/students/:studentId/documents` | `ADMIN`, `STUDENT` (self) | List student documents |
| `POST` | `/api/v1/students/:studentId/documents` | `ADMIN` | Add document metadata |
| `DELETE` | `/api/v1/students/documents/:documentId` | `ADMIN` | Remove document metadata (audit-logged) |
| `PATCH` | `/api/v1/students/:studentId/status` | `ADMIN` | Set `active` / `inactive` / `graduated` |
| `GET` | `/api/v1/students/:studentId/history` | `ADMIN`, `STUDENT` (self) | Paginated combined student timeline |
| `POST` | `/api/v1/students/:studentId/enrollments` | `ADMIN` | Atomic batch assignment |
| `POST` | `/api/v1/students/:studentId/enrollments/:enrollmentId/transfer` | `ADMIN` | Atomic batch transfer |
| `POST` | `/api/v1/students/:studentId/withdraw` | `ADMIN` | Non-destructive withdrawal |

## 6. Key Validation, Business Rules & Security
- **Strict Student Isolation:** `STUDENT` role receives `403 FORBIDDEN` when accessing any other `studentId`.
- **Primary WhatsApp Rule:** Only one primary guardian per student (`idx_primary_guardian` partial unique index); `whatsappOptIn = true` requires `phone` and `verifiedAt`.
- **Historical Data Preservation:** Withdrawal/inactivation never deletes attendance, fee, or examination rows.
- **Duplicate Prevention:** Rejects duplicate email (`409`), duplicate `name + phone` guardian on same student (`409 GUARDIAN_DUPLICATE`), duplicate active batch enrollment (`409`).

## 7. Registration Dependency & Limitations
- **Shared Route Registration Required:** `registerStudentsRoutes(router)` must be imported and called in `backend/src/index.ts` (not modified here due to strict scope restrictions).
- **Executed Test Results:** **4/4 M02 tests PASSED** (student isolation `403`, `/me`, duplicate guardian `409`, assign → transfer → withdraw preserving history).
