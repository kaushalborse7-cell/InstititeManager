# Module 12 — Reports & Analytics

- **Responsible Team:** Team B (Kaushal & Viraj)
- **Backend Status:** **Implemented** — 36 endpoints under `/api/v1/reports` (`backend/src/modules/reports/`), including genuine zero-dependency **PDF (`.pdf`)** and **Excel (`.xlsx`)** binary exports.
- **Frontend Status:** Phase 1 landing shell only (`pages/ReportsPage.tsx` at `/admin/reports`) — frontend UI integration **pending**.
- **Database Tables Owned:** `saved_reports`, `report_exports` (`016_reports_and_analytics.sql`; zero new migrations needed).

## Frontend Developer API Handover

- **Local Backend URL:** `http://127.0.0.1:8787`
- **Local Auth Headers:** `X-Dev-User-Id: 1` (`ADMIN`), `2` (`TEACHER`, batches `1, 4, 7`), `5` (`STUDENT`, `studentId=1`, `batchId=1`).
- **Response Envelope (JSON):** `{ "data": ..., "meta": { "total", "page", "limit", "totalPages" } }`; Error `{ "error": { "code", "message", "details"? } }`.

### Endpoints (36 Total)

| Category | Method | URL | Roles |
| --- | --- | --- | --- |
| Fee Collection | GET | `/api/v1/reports/fees/collections` | `ADMIN` |
| Fee Collection | GET | `/api/v1/reports/fees/collections/summary` | `ADMIN` |
| Fee Collection | GET | `/api/v1/reports/fees/collections/trends` | `ADMIN` |
| Outstanding Fees | GET | `/api/v1/reports/fees/outstanding` | `ADMIN` |
| Outstanding Fees | GET | `/api/v1/reports/fees/outstanding/summary` | `ADMIN` |
| Outstanding Fees | GET | `/api/v1/reports/fees/outstanding/aging` | `ADMIN` |
| Attendance | GET | `/api/v1/reports/attendance` | `ADMIN`, `TEACHER`, `STUDENT` (self) |
| Attendance | GET | `/api/v1/reports/attendance/summary` | `ADMIN`, `TEACHER`, `STUDENT` (self) |
| Attendance | GET | `/api/v1/reports/attendance/trends` | `ADMIN`, `TEACHER`, `STUDENT` (self) |
| Attendance | GET | `/api/v1/reports/attendance/shortage` | `ADMIN`, `TEACHER` |
| Attendance | GET | `/api/v1/reports/attendance/late-entries` | `ADMIN`, `TEACHER`, `STUDENT` (self) |
| Examinations | GET | `/api/v1/reports/examinations` | `ADMIN`, `TEACHER`, `STUDENT` (published) |
| Examinations | GET | `/api/v1/reports/examinations/:examId` | `ADMIN`, `TEACHER`, `STUDENT` (published) |
| Examinations | GET | `/api/v1/reports/examinations/:examId/subjects` | `ADMIN`, `TEACHER`, `STUDENT` (published) |
| Examinations | GET | `/api/v1/reports/examinations/:examId/distribution` | `ADMIN`, `TEACHER` |
| Academic | GET | `/api/v1/reports/academic` | `ADMIN`, `TEACHER`, `STUDENT` (self) |
| Academic | GET | `/api/v1/reports/academic/homework` | `ADMIN`, `TEACHER`, `STUDENT` (self) |
| Academic | GET | `/api/v1/reports/academic/syllabus` | `ADMIN`, `TEACHER`, `STUDENT` |
| Student Reports | GET | `/api/v1/reports/students` | `ADMIN`, `TEACHER` |
| Student Reports | GET | `/api/v1/reports/students/:studentId` | `ADMIN`, `TEACHER` (assigned), `STUDENT` (self) |
| Student Reports | GET | `/api/v1/reports/me` | `STUDENT` |
| Batch Reports | GET | `/api/v1/reports/batches` | `ADMIN`, `TEACHER` (assigned) |
| Batch Reports | GET | `/api/v1/reports/batches/:batchId` | `ADMIN`, `TEACHER` (assigned) |
| Teacher Reports | GET | `/api/v1/reports/teachers` | `ADMIN` |
| Teacher Reports | GET | `/api/v1/reports/teachers/:teacherId` | `ADMIN`, `TEACHER` (self) |
| Dashboards | GET | `/api/v1/reports/dashboard/admin` | `ADMIN` |
| Dashboards | GET | `/api/v1/reports/dashboard/teacher` | `TEACHER` (or `ADMIN` + `?teacherId=`) |
| Dashboards | GET | `/api/v1/reports/dashboard/student` | `STUDENT` (or `ADMIN` + `?studentId=`) |
| Saved Reports | GET / POST | `/api/v1/reports/saved` | Owner-scoped (any auth) |
| Saved Reports | GET / PUT / DELETE | `/api/v1/reports/saved/:reportId` | Owner-scoped |
| Exports | POST | `/api/v1/reports/exports` | Role-scoped per `reportKey` |
| Exports | GET | `/api/v1/reports/exports` | Owner-scoped (`ADMIN` sees all) |
| Exports | GET | `/api/v1/reports/exports/:exportId` | Owner-scoped (`ADMIN` sees all) |

### Supported Export Request (`POST /api/v1/reports/exports`)
```json
{
  "reportKey": "fee-collection",
  "format": "pdf",
  "filters": { "dateFrom": "2026-09-01", "dateTo": "2026-12-31" }
}
```
- **Allowed `reportKey` values:** `fee-collection`, `fee-outstanding`, `attendance`, `attendance-shortage`, `attendance-late`, `examination`, `academic`, `homework`, `syllabus`, `student`, `batch`, `teacher`.
- **Allowed `format` values:** `pdf` (`application/pdf`), `xlsx` (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`).
- **Max rows per immediate export:** `5000` (exceeding returns `413 EXPORT_LIMIT_EXCEEDED`).
- **Storage note:** Persistent R2 storage is not configured; exports stream immediately as binary attachments and `report_exports` records `status: "ready"`, `object_key: null`, `downloadAvailable: false`.
- **Axios binary download tip (React):**
```ts
const res = await apiClient.post('/api/v1/reports/exports', payload, {
  responseType: 'blob',
  withCredentials: false,
});
```
> **CORS note:** `backend/src/core.ts` does not currently send `Access-Control-Expose-Headers: Content-Disposition`, so browser JS should derive fallback filenames locally (e.g., `${reportKey}.${format}`) until shared CORS headers are updated.

### Key Rules for Frontend Integration
1. All fee fields are **integer paise** (`*Paise`); divide by `100` only for display formatting (`₹34,25,000`).
2. Keep `attendance.lecture` and `attendance.daily` displayed separately; render `null` percentages as `—`.
3. Never expose financial fields or admin/teacher reports to unauthorized roles.
4. Surface `gradingConfig.warnings` when `isConsistent === false` (seeded `F` band carries `is_passing=1`).
