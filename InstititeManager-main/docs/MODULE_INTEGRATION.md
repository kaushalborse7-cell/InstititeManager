# Module Integration Guide

## Isolation Rules

1. Each module exports its public entry pages and approved APIs from `src/modules/<module>/index.ts`.
2. Never import private components/hooks/services from another module directory.
3. Consume backend APIs exclusively via `src/services/apiClient.ts` and TanStack Query (`src/services/queryClient.ts`).
4. Share canonical IDs (`instituteId`, `studentId`, `teacherId`, `staffId`, `batchId`, `subjectId`, `classroomId`, `lectureId`, `examinationId`, `paymentId`, `academicYearId`).

## Adding Sub-Routes Inside a Module

All central role routes already mount module entry points with wildcard suffixes (`path: 'students/*'`). During Phase 4, each team can add internal nested `<Routes>` inside their own module directory **without repeatedly editing `src/routes/` or `src/config/navigation.ts`**.

## Formatting & Locale Standards

- Currency: `formatCurrencyINR(amount)` (e.g., `₹1,25,000`).
- Dates & Times: `formatDateInInstituteTZ` / `formatShortDate` (default timezone `Asia/Kolkata`).
- Unknown/unloaded values: `—` (em dash) — never display fabricated numbers.
