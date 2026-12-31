# Team Collaboration & Shared File Protection

## Module Ownership (Locked)

- **Team A (Gunesh & Tofik):** `admissions`, `students`, `fees`, `staff`, `batches`, `timetable`
- **Team B (Kaushal & Viraj):** `attendance`, `learning`, `examinations`, `performance`, `communication`, `reports`

## Shared Files Requiring Team Coordination

Coordinate via pull request review with both teams before editing:

- `package.json`, `frontend/package.json`, and lockfiles
- `frontend/src/styles/index.css` and `frontend/tailwind.config.ts`
- `frontend/UI_LOCK.md`
- `frontend/src/components/**`
- `frontend/src/layouts/**`
- `frontend/src/routes/**`
- `frontend/src/config/{branding,navigation,permissions,app}.ts`
- `frontend/src/services/{apiClient,queryClient}.ts`
- `frontend/src/store/**`

## Pull Request Checklist

- Branch created from `develop`
- Only assigned module files touched (shared edits explicitly noted)
- `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` pass
- No hardcoded dummy production data or secrets
- Compliant with `frontend/UI_LOCK.md`
