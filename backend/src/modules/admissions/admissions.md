# Module 01 — Admission Management

- **Directory:** `backend/src/modules/admissions/`
- **API Base Path:** `/api/v1/admissions`
- **Status:** Complete (verified against isolated D1 SQLite migrations `000–021`)
- **Last Updated:** 2027-01-01

## 1. Overview
Manages the complete prospective-student admission pipeline from first enquiry through follow-ups, demo lecture booking, student registration, admission form submission, document collection/verification, seat-checked batch allocation, confirmation (with optional login activation, fee plan association, and PDF confirmation letter), cancellation, and full audit history.

## 2. Complete Feature List
- Admission enquiries (CRUD, status pipeline `new` → `contacted` → `demo` → `converted` / `closed`, soft-close)
- Enquiry follow-ups (scheduling, overdue detection, remarks, auto-promotion from `new` to `contacted`)
- Demo lecture booking (batch-validated scheduling, auto-promotion to `demo`, teacher read scope)
- Student registration & guardians (auto-generated `ADM-YYYY-XXXX` admission numbers, duplicate email/UID/admission-number prevention, multiple guardians, single primary WhatsApp opt-in enforcement)
- Admission forms (existing student/enrollment, existing student + `batchId`, or inline registration + `batchId`, completeness checklist)
- Document collection & verification (`student_documents` metadata + zero-migration verification status recorded in `audit_logs`)
- Batch allocation & transfers (atomic conditional capacity enforcement via `v_enrollment_summary` / SQLite `COUNT`, transfer history in `student_transfers`)
- Admission confirmation, rejection, cancellation & PDF confirmation letter (`%PDF-1.4` zero-dependency generator)

## 3. Folder Structure & File Responsibilities
| File | Responsibility |
| --- | --- |
| `routes.ts` | Registers 35 HTTP endpoints under `/api/v1/admissions` (static routes before parameterized) |
| `service.ts` | Business rules, RBAC scoping, checklist generation, confirmation & cancellation orchestration |
| `repository.ts` | Parameterized D1 SQL queries, atomic `DB.batch` writes, race-safe conditional inserts |
| `schemas.ts` | Zod request/query validation matching D1 `CHECK` constraints |
| `types.ts` | Row and domain TypeScript interfaces |
| `pdf.ts` | Zero-dependency Workers-native PDF 1.4 confirmation letter generator |
| `admissions.md` | This documentation file |

## 4. Database Tables & Views Used
- **Tables:** `enquiries`, `enquiry_followups`, `demo_classes`, `students`, `users`, `roles`, `guardians`, `student_guardians`, `admissions`, `student_documents`, `enrollments`, `student_transfers`, `batches`, `courses`, `branches`, `academic_years`, `fee_plans`, `student_fee_plans`, `institutes`, `audit_logs`
- **Views:** `v_enrollment_summary`

## 5. Relationships
`courses`/`branches` → `enquiries` → `enquiry_followups` / `demo_classes` → `admissions` ← `students` (`users`) & `enrollments` (`batches`) ← `student_fee_plans`.

## 6. Complete API Endpoint Table (35 endpoints)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admissions/overview` | `ADMIN` | Pipeline metrics across all 8 stages |
| `GET` | `/api/v1/admissions/enquiries` | `ADMIN` | List/filter/search enquiries + statusCounts |
| `POST` | `/api/v1/admissions/enquiries` | `ADMIN` | Create enquiry |
| `GET` | `/api/v1/admissions/enquiries/:enquiryId` | `ADMIN` | Enquiry dossier with follow-ups, demos, audit logs |
| `PATCH` | `/api/v1/admissions/enquiries/:enquiryId` | `ADMIN` | Update enquiry / status |
| `DELETE` | `/api/v1/admissions/enquiries/:enquiryId` | `ADMIN` | Soft-close enquiry & cancel pending follow-ups |
| `GET` | `/api/v1/admissions/followups` | `ADMIN` | List follow-ups (`overdueOnly` supported) |
| `POST` | `/api/v1/admissions/enquiries/:enquiryId/followups` | `ADMIN` | Schedule follow-up |
| `PATCH` | `/api/v1/admissions/followups/:followupId` | `ADMIN` | Update follow-up |
| `GET` | `/api/v1/admissions/demos` | `ADMIN`, `TEACHER` | List demo bookings (teacher scoped to assigned batches) |
| `POST` | `/api/v1/admissions/demos` | `ADMIN` | Book demo class |
| `PATCH` | `/api/v1/admissions/demos/:demoId` | `ADMIN` | Update demo status/time/batch |
| `GET` | `/api/v1/admissions/registrations` | `ADMIN` | List registered students |
| `POST` | `/api/v1/admissions/registrations` | `ADMIN` | Register student + pending login + guardians |
| `GET` | `/api/v1/admissions/registrations/:studentId` | `ADMIN`, `STUDENT` (self) | Full registration dossier |
| `PATCH` | `/api/v1/admissions/registrations/:studentId` | `ADMIN` | Update student/user profile |
| `POST` | `/api/v1/admissions/registrations/:studentId/guardians` | `ADMIN` | Add guardian |
| `PATCH` | `/api/v1/admissions/registrations/:studentId/guardians/:guardianId` | `ADMIN` | Update guardian / swap primary |
| `GET` | `/api/v1/admissions/forms` | `ADMIN`, `STUDENT` (self) | List admission forms |
| `POST` | `/api/v1/admissions/forms` | `ADMIN` | Submit admission form (inline or existing) |
| `GET` | `/api/v1/admissions/forms/:admissionId` | `ADMIN`, `STUDENT` (self) | Form dossier + `formChecklist` |
| `PATCH` | `/api/v1/admissions/forms/:admissionId` | `ADMIN` | Update pending form |
| `GET` | `/api/v1/admissions/students/:studentId/documents` | `ADMIN`, `STUDENT` (self) | List student documents + `verification_status` |
| `POST` | `/api/v1/admissions/students/:studentId/documents` | `ADMIN` | Add document metadata |
| `PATCH` | `/api/v1/admissions/documents/:documentId/verify` | `ADMIN` | Mark document `verified` or `rejected` (audit-logged) |
| `DELETE` | `/api/v1/admissions/documents/:documentId` | `ADMIN` | Delete document metadata (audit-logged) |
| `GET` | `/api/v1/admissions/batches/availability` | `ADMIN`, `TEACHER` | Live seat counts via `v_enrollment_summary` |
| `GET` | `/api/v1/admissions/enrollments` | `ADMIN`, `TEACHER`, `STUDENT` | Scoped enrollment list |
| `POST` | `/api/v1/admissions/enrollments` | `ADMIN` | Atomic seat-checked allocation |
| `POST` | `/api/v1/admissions/enrollments/:enrollmentId/transfer` | `ADMIN` | Transfer enrollment to new batch |
| `PATCH` | `/api/v1/admissions/enrollments/:enrollmentId/status` | `ADMIN` | Update enrollment status |
| `POST` | `/api/v1/admissions/:admissionId/confirm` | `ADMIN` | Confirm/reject atomically (`activateLogin`, `requireDocuments`, `feePlanId`) |
| `POST` | `/api/v1/admissions/:admissionId/cancel` | `ADMIN` | Cancel admission & withdraw enrollment (preserves history) |
| `GET` | `/api/v1/admissions/:admissionId/confirmation-pdf` | `ADMIN`, `STUDENT` (self) | Download `%PDF-1.4` confirmation letter |
| `GET` | `/api/v1/admissions/:admissionId/audit-logs` | `ADMIN` | Admission audit history |

## 7. Request & Response Examples
- `POST /api/v1/admissions/:admissionId/confirm`
  ```json
  { "decision": "approved", "activateLogin": true, "requireDocuments": true, "feePlanId": 1 }
  ```
- Response (`200 OK`): `{ "data": { "id": 1, "status": "approved", "user_status": "active", "enquiry_status": "converted", ... }, "meta": {} }`
- Error Envelope: `{ "error": { "code": "ADMISSION_ALREADY_DECIDED", "message": "Admission 1 was already decided" } }`

## 8. Key Validation, Business Rules & Error Codes
- Double confirmation blocked atomically (`WHERE id = ? AND status = 'pending'`, checks `changes > 0`) → `409 ADMISSION_ALREADY_DECIDED`
- Concurrent seat overflow blocked via conditional `INSERT ... SELECT` → `409 ALLOCATION_CONFLICT`
- Duplicate email / Firebase UID / admission number → `409`
- `whatsappOptIn = true` requires both `phone` and `verifiedAt` → `400`
- Fee plan course/academic-year mismatch → `400 FEE_PLAN_MISMATCH`
- Student accessing admin routes → `403 FORBIDDEN`
- Missing bearer token in Firebase mode → `401 AUTH_MISSING_TOKEN`
- Missing records → `404`

## 9. Dependencies & Limitations
- **Dependencies:** `courses`, `branches`, `batches`, `academic_years`, `users`, `roles`, `fee_plans`, `v_enrollment_summary`, `audit_logs`.
- **Known Limitations:** `student_documents` has no dedicated `verification_status` column in migrations `000–021`; verification state is tracked durably via `audit_logs` without altering applied migrations. Shared route registration in `backend/src/index.ts` already registers `registerAdmissionsRoutes` (note new endpoints `/documents/:documentId/verify`, `/:admissionId/cancel`, and `/:admissionId/confirmation-pdf` should be added to the root `/` listing in `index.ts`).

## 10. Executed Test Results
Executed via isolated Node 24 + `node:sqlite` suite against migrations `000–021`: **6/6 M01 tests PASSED** (full pipeline + doc verify + fee plan association + PDF `%PDF-1.4` header + double-confirm `409` + duplicate email `409` + cancellation + student RBAC `403`).
