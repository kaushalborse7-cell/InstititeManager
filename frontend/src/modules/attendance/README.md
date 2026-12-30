# Module 07 — Attendance Management

- **Responsible Team:** Team B (Kaushal & Viraj)
- **Status:** Implemented (Frontend & Backend — 17 API endpoints under `/api/v1/attendance`)
- **Entry Page:** `pages/AttendancePage.tsx` (registered at `/admin/attendance`, `/teacher/attendance`, `/student/attendance`)
- **Implemented Scope:**
  - **Daily Attendance:** Session listing, creation drawer, student roster loading, draft saving, and attendance finalisation.
  - **Attendance Register:** Filterable attendance records, inline correction drawer, plus **Student Summary** and **Batch Summary** right-side drawers.
  - **Leave & Exceptions:** Leave listing, leave creation drawer, and approve/reject decision workflow.
  - **Late Entries:** Recording late entries and viewing late entry summaries.
  - **Absence Alerts:** Alert history and eligible alert retry (WhatsApp outbound messaging stays disabled locally).
  - **Attendance Rules:** Fetching and updating backend-configured attendance rules.
- **Database Requirement:** Requires local D1 migration `019_attendance_extensions.sql` applied on top of `000`–`018`.
- **UI Standard:** Follows [`UI_LOCK.md`](../../../UI_LOCK.md) v2.0 (green brand identity, subtle gradient, glass tables/drawers/notifications, accordion sidebar, filter drawer & chips).
- **Tests:** `tests/` (`attendance.schema.test.ts`, `attendance.service.test.ts`, `AttendancePage.test.tsx`).
- **Dependencies:** Consumes Students, Batches, Teachers, and Timetable. Feeds Performance and Communication.
