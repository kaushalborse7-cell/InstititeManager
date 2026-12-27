# Module 01 — Admission Management

- **Responsible Team:** Team A (Gunesh & Tofik)
- **Status:** Phase 1 landing shell implemented (business logic & backend pending)
- **Entry Page:** `pages/AdmissionsPage.tsx` (registered at `/admin/admissions`)
- **Planned Scope:** Admission enquiries, follow-ups, demo lecture booking, student registration, admission forms, document collection, batch allocation, admission confirmation.
- **Dependencies:** Consumes Batch Management (`batches`), feeds Student Management (`students`) and Fee Management (`fees`).
- **Folder Conventions:** `components/`, `pages/`, `hooks/`, `services/`, `types/`, `schemas/`, `tests/`.
- **Integration Rules:** Do not import another module's private components. Use shared components from `@/components/` and central `apiClient` from `@/services/apiClient.ts`.
