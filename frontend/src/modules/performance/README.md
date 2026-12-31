# Module 10 — Performance Analysis

- **Responsible Team:** Team B (Kaushal & Viraj)
- **Backend Status:** **Implemented** — 18 read-only endpoints under `/api/v1/performance` (`backend/src/modules/performance/`)
- **Frontend Status:** Phase 1 landing shell only (`pages/PerformancePage.tsx`) — frontend UI integration **pending**
- **Routes:** `/admin/performance`, `/teacher/performance`, `/student/performance`
- **Dependencies:** Read-only consumer of Students, Batches, Subjects, Attendance (`attendance`), Learning (`homework`), Examinations (`examinations`), and existing Performance tables (`performance_rules`, `student_goals`, `teacher_remarks`). No new database migration required (`000`–`021` sufficient).

## Frontend Developer API Handover

- **Local Backend URL:** `http://127.0.0.1:8787`
- **Local Auth Header:** `X-Dev-User-Id: 1` (`ADMIN`), `2` (`TEACHER`, assigned to batches `1, 4, 7` & subject `1`), `5` (`STUDENT`, `studentId = 1`, `enrollmentId = 1`, `batchId = 1`).
- **Response Envelope:** Success `{ "data": ..., "meta": { "total", "page", "limit", "totalPages" } }`; Error `{ "error": { "code", "message", "details"? } }`.

### Endpoints

| # | Method | URL | Roles | Key Query Params |
| --- | --- | --- | --- | --- |
| 1 | GET | `/api/v1/performance/me` | `STUDENT` | `enrollmentId`, `batchId`, `subjectId`, `examId`, `examTypeId`, `academicYearId`, `dateFrom`, `dateTo` |
| 2 | GET | `/api/v1/performance/students` | `ADMIN`, `TEACHER` | `studentId`, `batchId`, `academicYearId`, `dateFrom`, `dateTo`, `search`, `page`, `limit`, `sortBy`, `sortOrder` |
| 3 | GET | `/api/v1/performance/students/:studentId/overview` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Standard filter params |
| 4 | GET | `/api/v1/performance/students/:studentId/subjects` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Standard filter params |
| 5 | GET | `/api/v1/performance/students/:studentId/subjects/:subjectId` | `ADMIN`, `TEACHER` (assigned), `STUDENT` (self) | Standard filter params |
| 6 | GET | `/api/v1/performance/students/:studentId/comparisons` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Standard filter params + `compareExamId` |
| 7 | GET | `/api/v1/performance/students/:studentId/attendance-trends` | `ADMIN`, `TEACHER`, `STUDENT` (self) | `enrollmentId`, `batchId`, `subjectId`, `academicYearId`, `dateFrom`, `dateTo`, `period` (`daily\|weekly\|monthly`), `attendanceMode` (`lecture\|daily\|separate`) |
| 8 | GET | `/api/v1/performance/students/:studentId/score-analysis` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Standard filter params |
| 9 | GET | `/api/v1/performance/students/:studentId/history` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Standard filter params + `entryType`, `period`, `page`, `limit`, `sortOrder` |
| 10 | GET | `/api/v1/performance/students/:studentId/progress-report` | `ADMIN`, `TEACHER`, `STUDENT` (self) | Standard filter params |
| 11 | GET | `/api/v1/performance/batches` | `ADMIN`, `TEACHER` | `academicYearId`, `dateFrom`, `dateTo`, `search`, `page`, `limit`, `sortBy`, `sortOrder` |
| 12 | GET | `/api/v1/performance/batches/:batchId/overview` | `ADMIN`, `TEACHER` (assigned) | Standard filter params |
| 13 | GET | `/api/v1/performance/batches/:batchId/students` | `ADMIN`, `TEACHER` (assigned) | `subjectId`, `examId`, `examTypeId`, `academicYearId`, `dateFrom`, `dateTo`, `search`, `page`, `limit`, `sortBy`, `sortOrder` |
| 14 | GET | `/api/v1/performance/batches/:batchId/subjects` | `ADMIN`, `TEACHER` (assigned) | Standard filter params |
| 15 | GET | `/api/v1/performance/batches/:batchId/comparisons` | `ADMIN`, `TEACHER` (assigned) | Standard filter params + `compareExamId` |
| 16 | GET | `/api/v1/performance/batches/:batchId/attendance-trends` | `ADMIN`, `TEACHER` (assigned) | `subjectId`, `academicYearId`, `dateFrom`, `dateTo`, `period`, `attendanceMode` |
| 17 | GET | `/api/v1/performance/batches/:batchId/score-analysis` | `ADMIN`, `TEACHER` (assigned) | Standard filter params |
| 18 | GET | `/api/v1/performance/batches/:batchId/progress-report` | `ADMIN`, `TEACHER` (assigned) | Standard filter params |

### Sanitised Response Example (`GET /api/v1/performance/me`)
```json
{
  "data": {
    "student": {
      "studentId": 1,
      "enrollmentId": 1,
      "studentName": "Student 1",
      "admissionNumber": "ADM-001",
      "batchId": 1,
      "batchName": "Batch 1",
      "academicYearId": 1,
      "academicYearName": "2026-27",
      "enrollmentStatus": "active"
    },
    "examinations": {
      "totalEligible": 4,
      "attempted": 4,
      "missed": 0,
      "exempted": 0,
      "totalMarksObtained": 124,
      "totalEligibleMaxMarks": 200,
      "overallWeightedPercent": 62,
      "overallArithmeticMeanPercent": 62,
      "percentagePointChange": null,
      "trendDirection": "incomparable"
    },
    "attendance": {
      "lecture": { "eligibleSessions": 58, "attended": 51, "attendancePercent": 87.93 },
      "daily": { "eligibleSessions": 0, "attended": 0, "attendancePercent": null }
    },
    "homework": { "assigned": 0, "submitted": 0, "completionPercent": null },
    "gradingConfig": {
      "isConsistent": false,
      "warnings": ["Grade \"F\" (0%-39%) is marked as passing (is_passing=1)..."]
    }
  },
  "meta": {}
}
```

### Empty & Error Responses
- **Empty valid dataset:** `200 OK` with `{ "data": [], "meta": { "total": 0, "page": 1, "limit": 20, "totalPages": 1 } }` (lists) or `null` percentages (overviews).
- **Validation error (`400`):** `{ "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed", "details": [{ "path": "dateFrom", "message": "dateFrom cannot be after dateTo" }] } }`.
- **Forbidden (`403`):** `{ "error": { "code": "FORBIDDEN_STUDENT_SCOPE", "message": "Students can only view their own performance" } }`.
- **Not Found (`404`):** `{ "error": { "code": "STUDENT_NOT_FOUND", "message": "Student 999999 not found" } }`.

### Important Business Rules for Frontend Integration
1. Display `null` metrics as `—` (never `0%`).
2. Keep `attendance.lecture` and `attendance.daily` displayed separately.
3. Show `gradingConfig.warnings` when `gradingConfig.isConsistent === false`.
4. Use `percentagePointChange` for exam comparisons (comparing normalised %, never raw marks).
5. Do not expose peer rankings or batch-wide views to `STUDENT` accounts.
