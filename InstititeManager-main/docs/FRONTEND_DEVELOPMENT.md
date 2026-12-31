# Frontend Development Guide

> **Phase 1 Status:** Shared frontend foundation, design tokens, application shell, dashboards, 12 module landing shells, and reusable component library are implemented.

## Commands (Run From Repository Root)

```bash
npm install          # Install workspace dependencies
npm run dev          # Start Vite dev server (http://localhost:5173)
npm run build        # Type-check and build production bundle
npm run lint         # Run ESLint across frontend
npm run typecheck    # Run strict TypeScript checking
npm run test         # Run Vitest unit & component tests
npm run test:e2e     # Run Playwright browser tests
```

## Development Preview Mode

- Open `/login` during `npm run dev` to access **Development Preview Only** buttons for Admin, Teacher, and Student portals.
- Open `/dev/ui-kit` during `npm run dev` to browse and interact with shared UI components and locked design tokens.
- Both preview features are gated behind `import.meta.env.DEV` and are **excluded from production builds**.

## Where to Work

- **Team A (Gunesh & Tofik):** `frontend/src/modules/{admissions,students,fees,staff,batches,timetable}/`
- **Team B (Kaushal & Viraj):** `frontend/src/modules/{attendance,learning,examinations,performance,communication,reports}/`

## Key Shared Configuration

- Branding: `frontend/src/config/branding.ts`
- Navigation: `frontend/src/config/navigation.ts`
- Permissions: `frontend/src/config/permissions.ts`
- Environment config: `frontend/src/config/app.ts`
- Design tokens: `frontend/src/styles/index.css`
- Axios API client: `frontend/src/services/apiClient.ts`
- TanStack Query client: `frontend/src/services/queryClient.ts`
