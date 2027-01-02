# Module 01 — Admission Management (Frontend)

- **Responsible Team:** Team A (Gunesh & Tofik)
- **Status:** Complete UI implementation wired to live `/api/v1/admissions` backend (35 endpoints)
- **Entry Page:** `pages/AdmissionsPage.tsx` (registered at `/admin/admissions`)
- **UI System:** Enterprise Green ERP — `frontend/UI_LOCK.md` v2.0 (light theme, translucent glass surfaces, right-side slide-in drawers, `FilterDrawer` + `FilterChips`, Sonner toast notifications)
- **Backend Base URL:** `VITE_API_BASE_URL=http://127.0.0.1:8787` (`frontend/.env.local`)

## Tabs (URL-Synced via `?tab=...`)

| Tab Query | Label | Features |
| --- | --- | --- |
| `?tab=overview` | Overview | Pipeline KPI cards (clickable navigation), enquiry conversion breakdown, seat utilization & login activation progress bars |
| `?tab=enquiries` | Enquiries | Search, status summary strip, `FilterDrawer` + `FilterChips`, create/edit drawer, dossier details drawer (with follow-ups, demos, audit logs, shortcuts), soft-close with confirmation |
| `?tab=followups` | Follow-ups | Status & `Overdue Only` filters, overdue row highlighting, schedule follow-up drawer, quick complete/cancel actions |
| `?tab=demos` | Demo Bookings | Status filters, book demo drawer (live batch dropdown), inline status transitions (`scheduled`, `attended`, `missed`, `cancelled`) |
| `?tab=registrations` | Registrations | Search & login status filters, register student drawer (with inline primary guardian & WhatsApp verification rule), student dossier drawer, add/edit guardian drawer |
| `?tab=forms` | Admission Forms | Search, status strip, filters, 3-mode create drawer (existing student + new batch / existing enrollment / inline registration), pending edit mode, dossier drawer with `formChecklist` & audit logs, confirm/reject/cancel dialog, confirmation PDF download (enabled only when `status === 'approved'`) |
| `?tab=documents` | Documents | Lookup by Student ID, add document reference, verify/reject drawer, delete document with confirmation |
| `?tab=allocations` | Batch Allocation | Live batch seat availability cards (`onlyWithSeats`, `includeArchived`), enrollments table with search/status filters, allocate seat drawer, transfer batch drawer, withdraw confirmation |

## Folder Structure

```text
frontend/src/modules/admissions/
├── index.ts
├── README.md
├── pages/
│   ├── AdmissionsPage.tsx
│   ├── AdmissionsPage.module.css
│   ├── overview/OverviewTab.tsx
│   ├── enquiries/EnquiriesTab.tsx
│   ├── followups/FollowupsTab.tsx
│   ├── demos/DemosTab.tsx
│   ├── registrations/RegistrationsTab.tsx
│   ├── forms/FormsTab.tsx
│   ├── documents/DocumentsTab.tsx
│   └── allocations/AllocationsTab.tsx
├── components/
│   ├── enquiries/{EnquiryFormDrawer,EnquiryDetailsDrawer}.tsx
│   ├── followups/FollowupFormDrawer.tsx
│   ├── demos/DemoFormDrawer.tsx
│   ├── registrations/{RegistrationFormDrawer,RegistrationDetailsDrawer,GuardianFormDrawer}.tsx
│   ├── forms/{AdmissionFormDrawer,AdmissionDetailsDrawer,ConfirmAdmissionDialog}.tsx
│   ├── documents/{DocumentFormDrawer,VerifyDocumentDrawer}.tsx
│   ├── allocations/{AllocateBatchDrawer,TransferBatchDrawer}.tsx
│   └── shared/{FilterDrawer,FilterChips,admissionsFormatters,notify}.*
├── hooks/useAdmissions.ts
├── services/admissions.service.ts
├── schemas/admissions.schema.ts
├── types/admissions.types.ts
└── tests/
    ├── admissions.schema.test.ts
    ├── admissions.service.test.ts
    └── AdmissionsPage.test.tsx
```

## API Endpoints Wired (35 Total)

- **Overview (1):** `GET /overview`
- **Enquiries (5):** `GET /enquiries`, `POST /enquiries`, `GET /enquiries/:enquiryId`, `PATCH /enquiries/:enquiryId`, `DELETE /enquiries/:enquiryId`
- **Follow-ups (3):** `GET /followups`, `POST /enquiries/:enquiryId/followups`, `PATCH /followups/:followupId`
- **Demo Bookings (3):** `GET /demos`, `POST /demos`, `PATCH /demos/:demoId`
- **Registrations & Guardians (6):** `GET /registrations`, `POST /registrations`, `GET /registrations/:studentId`, `PATCH /registrations/:studentId`, `POST /registrations/:studentId/guardians`, `PATCH /registrations/:studentId/guardians/:guardianId`
- **Admission Forms & Confirmation (8):** `GET /forms`, `POST /forms`, `GET /forms/:admissionId`, `PATCH /forms/:admissionId`, `POST /:admissionId/confirm`, `POST /:admissionId/cancel`, `GET /:admissionId/confirmation-pdf` (blob download), `GET /:admissionId/audit-logs`
- **Documents (4):** `GET /students/:studentId/documents`, `POST /students/:studentId/documents`, `PATCH /documents/:documentId/verify`, `DELETE /documents/:documentId`
- **Batch Availability & Enrollments (5):** `GET /batches/availability`, `GET /enrollments`, `POST /enrollments`, `POST /enrollments/:enrollmentId/transfer`, `PATCH /enrollments/:enrollmentId/status`

All paths are prefixed with `/api/v1/admissions`. Outbound WhatsApp and payment gateway actions remain disabled.

## Known Limitations & Integration Notes

- **CORS Credential Mismatch:** `frontend/src/services/apiClient.ts` enables `withCredentials: true`, while `backend/src/core.ts` returns `Access-Control-Allow-Origin: *` without `Access-Control-Allow-Credentials: true`. `admissions.service.ts` passes `{ withCredentials: false }` per request (matching `examinations` and `learning`) so browser calls succeed without modifying shared files.
- **Master Data Lookups:** Batch dropdowns load dynamically from `GET /api/v1/admissions/batches/availability`. Separate lookup endpoints for courses, branches, and fee plans are not yet registered in `backend/src/index.ts`, so those forms accept validated positive-integer IDs.
- **Role Routes:** Only `/admin/admissions` is registered in the shared router; `/teacher/admissions` and `/student/admissions` are not registered (`teacher.routes.tsx` and `student.routes.tsx` were left untouched).

## Verification Results

Run from `frontend/`:

- `..\node_modules\.bin\tsc.cmd -b --noEmit` — **Passed** (exit code `0`)
- `..\node_modules\.bin\eslint.cmd src/modules/admissions` — **Passed** (exit code `0`, 0 errors, 0 warnings)
- `..\node_modules\.bin\vitest.cmd run src/modules/admissions` — **Passed** (3 test files, 15 tests passed)
- `..\node_modules\.bin\vite.cmd build` — **Passed** (exit code `0`, built in 23.28s)
- Live API smoke check against `http://127.0.0.1:8787` — **Passed** (`health`, `overview`, `enquiries`, `followups`, `demos`, `registrations`, `forms`, `students/5/documents`, `batches/availability`, `enrollments`, `1/audit-logs`, `1/confirmation-pdf` all returned `200 OK`)
