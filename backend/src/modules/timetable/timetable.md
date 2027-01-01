# Module 06 — Timetable & Scheduling

- **Directory:** `backend/src/modules/timetable/`
- **API Base Path:** `/api/v1/timetable`
- **Status:** Complete (newly implemented following reference architecture, verified against D1 schema `000–021`)
- **Last Updated:** 2027-01-01

## 1. Overview
Provides complete lecture scheduling, recurring schedule generation, rescheduling, cancellation, teacher & classroom schedules, daily/weekly timetable views (Asia/Kolkata day boundaries), academic calendar management, examination schedule integration, and atomic multi-resource conflict detection.

## 2. Folder Structure & File Responsibilities
| File | Responsibility |
| --- | --- |
| `routes.ts` | Registers 16 HTTP endpoints under `/api/v1/timetable` |
| `service.ts` | Interval overlap engine, exam integration, availability/leave/holiday checks, recurring generator, RBAC |
| `repository.ts` | Parameterized D1 SQL with race-safe atomic `INSERT/UPDATE ... WHERE NOT EXISTS (...)` |
| `schemas.ts` | Zod validation for timestamps, dates, weekdays, recurrence, conflict checks |
| `types.ts` | Domain types & conflict result structures |
| `timetable.md` | This documentation file |

## 3. Database Tables Used
`lecture_schedules`, `academic_calendar`, `batch_subjects`, `batches`, `subjects`, `teachers`, `teacher_assignments`, `teacher_leaves`, `teacher_availability`, `rooms`, `branches`, `academic_years`, `enrollments`, `examinations`, `exam_subjects`, `audit_logs`.

## 4. Complete API Endpoint Table (16 endpoints)
| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/timetable/daily` | `ADMIN`, `TEACHER`, `STUDENT` | IST daily timetable (lectures + exams) |
| `GET` | `/api/v1/timetable/weekly` | `ADMIN`, `TEACHER`, `STUDENT` | IST 7-day weekly timetable |
| `GET` | `/api/v1/timetable/exams` | `ADMIN`, `TEACHER`, `STUDENT` | Scheduled exam subjects view |
| `POST` | `/api/v1/timetable/conflicts/check` | `ADMIN`, `TEACHER` | Dry-run conflict check for slot |
| `GET` | `/api/v1/timetable/teachers/:teacherId/schedule` | `ADMIN`, `TEACHER` (self) | Teacher schedule |
| `GET` | `/api/v1/timetable/rooms/:roomId/schedule` | `ADMIN`, `TEACHER` | Room schedule (lectures + exams) |
| `GET` | `/api/v1/timetable/calendar` | `ADMIN`, `TEACHER`, `STUDENT` | List academic calendar events |
| `POST` | `/api/v1/timetable/calendar` | `ADMIN` | Create holiday/event/working day |
| `DELETE` | `/api/v1/timetable/calendar/:eventId` | `ADMIN` | Remove calendar event |
| `POST` | `/api/v1/timetable/lectures/recurring` | `ADMIN` | Generate recurring lectures (skips conflicts/holidays) |
| `GET` | `/api/v1/timetable/lectures` | `ADMIN`, `TEACHER`, `STUDENT` | Paginated lecture list |
| `POST` | `/api/v1/timetable/lectures` | `ADMIN` | Schedule single lecture (atomic conflict guards) |
| `GET` | `/api/v1/timetable/lectures/:lectureId` | `ADMIN`, `TEACHER`, `STUDENT` | Single lecture details |
| `PATCH` | `/api/v1/timetable/lectures/:lectureId` | `ADMIN` | Update lecture (excludes self from conflict check) |
| `POST` | `/api/v1/timetable/lectures/:lectureId/reschedule` | `ADMIN` | Reschedule lecture with audit log |
| `POST` | `/api/v1/timetable/lectures/:lectureId/cancel` | `ADMIN` | Cancel lecture (frees slot) |

## 5. Overlap Detection Rules
Strict half-open interval intersection: `existing.starts_at < new.ends_at AND existing.ends_at > new.starts_at`
- Back-to-back slots (`10:00–11:00` and `11:00–12:00`) are **allowed**.
- Cancelled lectures (`status = 'cancelled'`) are **ignored** and free the slot.
- Edits exclude `l.id <> lectureId` so an unchanged lecture never conflicts with itself.
- Enforces: teacher conflict, room conflict, batch conflict, approved teacher leave (IST calendar date), teacher availability window (when configured), exam batch/room conflict (`exam_subjects` using `ends_at` or `duration_minutes`), room branch match, room capacity ≥ batch capacity, teacher assignment, academic year bounds, and holiday guard.
- **Race Safety:** `createLectureAtomic` and `updateLectureAtomic` re-verify teacher/room/batch overlaps and approved leave inside a single SQLite conditional statement.

## 6. Registration Dependency & Limitations
- **Shared Route Registration Required:** `registerTimetableRoutes(router)` must be imported and called in `backend/src/index.ts`.
- **Note:** Exam conflict detection runs in `evaluateConflicts` prior to the atomic SQLite write (covering `exam_subjects.ends_at` or fallback `duration_minutes` from migration `021`).

## 7. Executed Test Results
**11/11 M06 tests PASSED**:
- Case 1 (Teacher A overlap `10:30–11:30`): REJECT `409 TEACHER_CONFLICT`
- Case 2 (Room 101 overlap `10:15–11:15`): REJECT `409 ROOM_CONFLICT`
- Case 3 (Batch A overlap `10:00–11:00`): REJECT `409 BATCH_CONFLICT`
- Case 4 (Teacher A approved leave): REJECT `409 TEACHER_ON_LEAVE`
- Case 5 (Back-to-back `11:00–12:00`): ALLOW `201`
- Case 6 (Exam overlap): REJECT `409 EXAM_BATCH_CONFLICT`
- Case 7 (Self-edit without time change): ALLOW `200`
- Extra: Cancel frees slot, full containment + concurrent duplicate booking (`1` × `201`, `1` × `409`), daily/weekly IST views, recurring skipping holidays & leave, room capacity too small (`409`), identical slot (`409`), missing lecture (`404`).
