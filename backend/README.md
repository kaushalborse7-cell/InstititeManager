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
        └── attendance/
            ├── routes.ts         # HTTP route bindings (/api/v1/attendance/...)
            ├── service.ts        # Business rules, RBAC scoping, window checks
            ├── repository.ts     # Parameterized D1 SQL & DB.batch writes
            └── schemas.ts        # Zod request/query validation
```

## Running Locally

From `backend/`:

```powershell
cd backend
npm run dev
```

Or from the repository root:

```powershell
npx wrangler dev backend/src/index.ts --local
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
```

## Typecheck

```powershell
npx tsc -p backend/tsconfig.json --noEmit
```
