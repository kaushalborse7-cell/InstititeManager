# Module 09 — Examination Management

- **Responsible Team:** Team B (Kaushal & Viraj)
- **Status:** Implemented (Frontend & Backend — 24 API endpoints under `/api/v1/exams`)
- **Entry Page:** `pages/ExaminationsPage.tsx` (registered at `/admin/examinations` plus Teacher/Student routes; deep-links via `?tab=exams|papers|marks|results|grading`)
- **Implemented Scope:**
  - **Examinations:** Listing, `FilterDrawer` & `FilterChips`, live `ExamTypesDrawer` (`GET/POST /api/v1/exams/types`), create/edit drawer, `ExamDetailsDrawer` (subject scheduling with `overlapWarnings`, `verify`/`publish`/`lock`/`unlock` workflow with confirmation dialogs), and `CandidatesDrawer` (generation & eligibility overrides).
  - **Question Papers & Bank:** Staff Question Bank table/filters/creation drawer (theory & MCQ), plus `QuestionPaperDrawer` by `Exam Subject ID` (students receive read-only access without answer key during the configured window).
  - **Marks Entry:** Load Exam ID → select scheduled subject → bulk entry table supporting `scored`, `absent` (stored as `null`, never `0`), and `exempted`, max-mark validation, lock awareness, and audited `CorrectMarkDrawer`.
  - **Results:** Staff toggle between `Preview Results` and `Report Cards`; students view published `Report Cards` only. Subject-wise breakdowns open in a right-side summary drawer using backend-calculated totals, percentages, grades, outcomes, and ranks.
  - **Grading Rules:** Read-only band table for non-admins; editable add/remove/save table for `ADMIN`.
- **Database Requirement:** Requires local D1 migration `021_examination_management_extensions.sql` applied on top of `000`–`018`.
- **Folder Structure:** `components/`, `pages/`, `hooks/useExaminations.ts`, `services/examinations.service.ts`, `schemas/examinations.schema.ts`, `types/examinations.types.ts`, `tests/`.
- **Note on Lookups:** Exam types load dynamically from `/api/v1/exams/types`. Lookup endpoints for batches, batch subjects, rooms, subjects, and students are not yet provided, so validated numeric ID inputs are used.
- **Tests:** `tests/` (`examinations.schema.test.ts`, `examinations.service.test.ts`, `ExaminationsPage.test.tsx`).
- **Data Ownership:** Canonical source of `examinationId`. Published results are protected from unsafe deletion.
