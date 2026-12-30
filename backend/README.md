# Institute Management System — Backend API

Cloudflare Workers + TypeScript + D1 (SQLite) backend for the Institute Management System.

## Folder Structure

```text
backend/
├── README.md
├── tsconfig.json
└── src/
    ├── index.ts                  # Worker entrypoint, GET /, GET /api/v1/health
    ├── core.ts                   # Router, JSON envelopes, Asia/Kolkata dates, auth/RBAC
    └── modules/
        ├── attendance/           # Module 07 — Attendance Management (17 endpoints)
        │   ├── routes.ts         # HTTP route bindings (/api/v1/attendance/...)
        │   ├── service.ts        # Business rules, RBAC scoping, window checks
        │   ├── repository.ts     # Parameterized D1 SQL & DB.batch writes
        │   └── schemas.ts        # Zod request/query validation
        ├── learning/             # Module 08 — Learning Management (37 endpoints)
        │   ├── routes.ts         # HTTP route bindings (/api/v1/lms/...)
        │   ├── service.ts        # Materials, homework, submissions, doubts, syllabus
        │   ├── repository.ts     # Parameterized D1 SQL & DB.batch writes
        │   ├── schemas.ts        # Zod request/query validation
        │   └── types.ts          # Learning DTOs & domain types
        └── examinations/         # Module 09 — Examination Management (24 endpoints)
            ├── routes.ts         # HTTP route bindings (/api/v1/exams/...)
            ├── service.ts        # Exams, papers, candidates, marks, results, workflow
            ├── repository.ts     # Parameterized D1 SQL & DB.batch writes
            ├── schemas.ts        # Zod request/query validation
            └── types.ts          # Examination DTOs & domain types
```

## Running Locally

From `backend/`:

```powershell
cd backend
npm run dev
```

Or from the repository root (persisting local D1 state):

```powershell
npx wrangler dev backend/src/index.ts --config wrangler.jsonc --persist-to .wrangler/state --local --ip 127.0.0.1 --port 8787
```

Before running locally for the first time (or after pulling new migrations), apply pending local D1 migrations (`000`–`021`):

```powershell
npx wrangler d1 migrations apply DB --config wrangler.jsonc --persist-to .wrangler/state --local
```

The API will be available at `http://127.0.0.1:8787/`.

- Opening `http://127.0.0.1:8787/` returns service info and the full list of endpoints.
- Health check: `http://127.0.0.1:8787/api/v1/health`.

## Authentication Mode

- **Default (`AUTH_REQUIRED` not set or `false`)**: Firebase authentication is disabled so you can test all modules immediately. Requests default to user ID `1` (`ADMIN`), or you can impersonate any user by passing the `X-Dev-User-Id` header (e.g., `2` for Teacher, `5` for Student).
- **Firebase Mode (`AUTH_REQUIRED=true`)**: Verifies `Authorization: Bearer <Firebase ID Token>` against Google JWKS, maps `firebase_uid` to `users`, and rejects `pending`/`inactive` accounts.

## Quick Test Commands (PowerShell)

```powershell
# Root info
Invoke-RestMethod http://127.0.0.1:8787/

# Attendance rules (Admin)
Invoke-RestMethod http://127.0.0.1:8787/api/v1/attendance/rules

# List sessions as Teacher (user ID 2)
Invoke-RestMethod -Headers @{ "X-Dev-User-Id" = "2" } "http://127.0.0.1:8787/api/v1/attendance/sessions?limit=5"

# View session roster
Invoke-RestMethod http://127.0.0.1:8787/api/v1/attendance/sessions/1/roster

# View attendance register as Student (user ID 5)
Invoke-RestMethod -Headers @{ "X-Dev-User-Id" = "5" } "http://127.0.0.1:8787/api/v1/attendance/register?limit=5"

# List learning study materials (Module 08)
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/lms/materials?limit=5"

# List examination types and exams (Module 09)
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/exams/types"
Invoke-RestMethod "http://127.0.0.1:8787/api/v1/exams?limit=5"
```

## Typecheck

```powershell
npx tsc -p backend/tsconfig.json --noEmit
```
