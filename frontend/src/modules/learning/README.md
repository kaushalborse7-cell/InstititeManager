# Module 08 — Learning Management

- **Responsible Team:** Team B (Kaushal & Viraj)
- **Status:** Implemented (Frontend & Backend — 37 API endpoints under `/api/v1/lms`)
- **Entry Page:** `pages/LearningPage.tsx` (registered at `/admin/learning` plus Teacher/Student routes; deep-links via `?tab=materials|homework|submissions|doubts|syllabus`)
- **Implemented Scope:**
  - **Study Materials:** Listing, filtering, create/edit drawer (external/Google Drive `https?://` links), publish/unpublish/archive/unarchive/delete actions.
  - **Homework & Assignments:** Listing with backend `effective_status`, create/edit/publish/archive/unarchive/delete drawers, student submission drawer, teacher submissions review/grade/return drawers.
  - **Student Learning Feed (Submissions tab):** Backed by `GET /api/v1/lms/student/dashboard` (role-restricted to `STUDENT`; returns `403` for `ADMIN`).
  - **Doubts & Replies:** Doubt listing, student doubt creation drawer, threaded reply drawer, resolve/reopen actions.
  - **Syllabus:** Chapter and topic CRUD drawers plus backend progress summary drawer.
- **Database Requirement:** Requires local D1 migration `020_learning_management_extensions.sql` applied on top of `000`–`018`.
- **Folder Structure:** `components/`, `pages/`, `hooks/useLearning.ts`, `services/learning.service.ts`, `schemas/learning.schema.ts`, `types/learning.types.ts`, `tests/`.
- **Note on Lookups:** Master-data lookup endpoints for batches, courses, subjects, and teachers are not yet implemented in the backend; validated numeric ID inputs are used.
- **Tests:** `tests/` (`learning.schema.test.ts`, `learning.service.test.ts`, `LearningPage.test.tsx`).
- **Dependencies:** Consumes Students, Teachers, Batches, and Subjects.
