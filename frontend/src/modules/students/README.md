# Module 02 — Student Management

- **Entry page:** `/admin/students`
- **Backend base path:** `/api/v1/students`
- **Route access:** Admin list/detail route is registered in the existing admin route tree. The backend also exposes `GET /api/v1/students/me` for a student’s own profile; this module does not add a student-role route.
- **Local API configuration:** `frontend/.env.local` should contain `VITE_API_BASE_URL=http://127.0.0.1:8787`. Restart Vite after changing it.

## Features

- Searchable, sortable, paginated student directory with All, Active, Inactive, Graduated, and Documents tabs.
- Student profile and personal information drawer.
- Academic enrollment history, guardian and primary WhatsApp-consent details, document metadata, login status, and paginated student history.
- Profile, guardian, login, and student-status updates.
- Guardian addition and editing; the UI validates that WhatsApp opt-in has a phone number and a valid verification timestamp.
- Document metadata addition and deletion. The API does not upload files or provide document verification status.
- Batch assignment, active enrollment transfer, and non-destructive withdrawal. The UI confirms sensitive actions and states that withdrawal preserves historical attendance, fee, and examination records.
- Batch and academic-year filters use the registered master-data list endpoints. Batch assignment uses the active batch list and reports lookup errors rather than fabricating options.

## Student API contracts

The route bindings in `backend/src/modules/students/routes.ts` expose these 18 endpoints:

| Method | Path |
| --- | --- |
| GET | `/api/v1/students` |
| GET | `/api/v1/students/me` |
| GET | `/api/v1/students/:studentId` |
| PATCH | `/api/v1/students/:studentId/profile` |
| GET | `/api/v1/students/:studentId/login` |
| PATCH | `/api/v1/students/:studentId/login` |
| GET | `/api/v1/students/:studentId/academics` |
| GET | `/api/v1/students/:studentId/guardians` |
| POST | `/api/v1/students/:studentId/guardians` |
| PATCH | `/api/v1/students/:studentId/guardians/:guardianId` |
| GET | `/api/v1/students/:studentId/documents` |
| POST | `/api/v1/students/:studentId/documents` |
| DELETE | `/api/v1/students/documents/:documentId` |
| PATCH | `/api/v1/students/:studentId/status` |
| GET | `/api/v1/students/:studentId/history` |
| POST | `/api/v1/students/:studentId/enrollments` |
| POST | `/api/v1/students/:studentId/enrollments/:enrollmentId/transfer` |
| POST | `/api/v1/students/:studentId/withdraw` |

Master-data lookups used by the interface:

- `GET /api/v1/batches?status=active&limit=100`
- `GET /api/v1/batches/academic-years?limit=100`

Success envelopes are read as `{ data, meta }`; malformed envelopes become an explicit `INVALID_RESPONSE_ENVELOPE` error. Response DTOs preserve the backend’s actual casing, including snake_case academic, history, and document rows.

## Authorization, CORS, and messaging

- The backend list endpoint is Admin-only. Student self-access remains backend-enforced through `/me` and self-scoped detail endpoints.
- The frontend’s shared Axios client enables credentials by default, while the Worker uses wildcard CORS origin. Student service requests explicitly set `withCredentials: false`, matching the established Admissions, Learning, Examination, and Attendance module patterns. The shared client and backend were not changed.
- Guardian consent can be reviewed and updated, but this module does not send WhatsApp messages. The document endpoint stores metadata only.

## Verification

- `npm.cmd run typecheck` — passed.
- From `frontend/`, `..\node_modules\.bin\eslint.cmd src\modules\students` — passed.
- `npm.cmd test --workspace=frontend -- src/modules/students --run` — passed (3 test files, 8 tests).
- `npm.cmd run build` — passed.
- Local smoke check — passed: `GET /api/v1/health`, `GET /api/v1/students?limit=1`, and both batch lookup endpoints returned HTTP 200 from local Wrangler/D1.
- Browser check — `/admin/students` rendered the directory and live student rows using the Admin development preview; no API/CORS/authentication errors were observed. Development preview is for UI review only, not production authentication.
- No migration, seed, write, or delete request was made. The local D1 contents were only read through GET endpoints.
- The browser console emitted the existing React Router v7 `startTransition` future-flag warning; it did not prevent the page from rendering.
