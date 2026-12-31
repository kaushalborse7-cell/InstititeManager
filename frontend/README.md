# Frontend Architecture & Developer Guide

> **Status:** Active Module Implementation — UI Lock v2.0 + Modules 07, 08 & 09 Integrated  
> **Mandatory Reading:** Before writing any frontend code, read the [Root README](../README.md), this file, and [`UI_LOCK.md`](./UI_LOCK.md).  
> **Quick Commands (from repo root):** `npm install` · `npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm run test` · `npm run test:e2e`.  
> **Local API Setup:** Create `frontend/.env.local` with `VITE_API_BASE_URL=http://127.0.0.1:8787` and apply local D1 migrations (`npx wrangler d1 migrations apply DB --config wrangler.jsonc --persist-to .wrangler/state --local`).  
> **Implemented Modules:** Module 07 (`attendance/`, 17 APIs), Module 08 (`learning/`, 37 APIs), Module 09 (`examinations/`, 24 APIs). Module 10 (`performance/`, 18 read-only APIs), Module 11 (`communication/`, 53 manual WhatsApp APIs), and Module 12 (`reports/`, 36 APIs + PDF/XLSX exports) backends are ready; frontend landing shells pending.  
> **Dev Preview Routes (excluded from production):** `/login` (role preview buttons) and `/dev/ui-kit` (component showcase).

---

## Table of Contents

1. [Frontend Overview](#1-frontend-overview)
2. [Frontend Technology Stack](#2-frontend-technology-stack)
3. [Complete Folder Structure](#3-complete-folder-structure)
4. [Explanation of Every Folder](#4-explanation-of-every-folder)
5. [Module Ownership](#5-module-ownership)
6. [Component Architecture](#6-component-architecture)
7. [Shared Component Usage](#7-shared-component-usage)
8. [Layout Architecture](#8-layout-architecture)
9. [Routing Conventions](#9-routing-conventions)
10. [Role-Based Navigation](#10-role-based-navigation)
11. [API Integration Rules](#11-api-integration-rules)
12. [State Management Rules](#12-state-management-rules)
13. [Form Handling Rules](#13-form-handling-rules)
14. [Validation Rules](#14-validation-rules)
15. [Table Implementation Rules](#15-table-implementation-rules)
16. [Chart Implementation Rules](#16-chart-implementation-rules)
17. [Responsive Design Rules](#17-responsive-design-rules)
18. [Accessibility Requirements](#18-accessibility-requirements)
19. [Error Handling](#19-error-handling)
20. [Loading States](#20-loading-states)
21. [Empty States](#21-empty-states)
22. [File Naming Conventions](#22-file-naming-conventions)
23. [Component Naming Conventions](#23-component-naming-conventions)
24. [TypeScript Conventions](#24-typescript-conventions)
25. [Import Conventions](#25-import-conventions)
26. [Testing Guidelines](#26-testing-guidelines)
27. [Git Collaboration Guidelines](#27-git-collaboration-guidelines)
28. [Instructions for Adding a New Module](#28-instructions-for-adding-a-new-module)
29. [Instructions for AI Coding Assistants](#29-instructions-for-ai-coding-assistants)
30. [Mandatory `UI_LOCK.md` Compliance](#30-mandatory-ui_lockmd-compliance)

---

## 1. Frontend Overview

The `frontend/` application will serve as the single unified web client for the Institute Management System across three authenticated user roles:

- **ADMIN** — Complete institute management workspace.
- **TEACHER** — Assigned batches, timetable, attendance, learning, exams, performance, doubts, and authorised announcements.
- **STUDENT** — Personal dashboard, timetable, attendance, learning materials, homework, results, notices, fees, and doubts.

Parents do not use a frontend portal; parent communication occurs via WhatsApp managed through the backend and Module 11 (`communication`).

Every screen must use **dynamic institute branding** and strictly follow [`UI_LOCK.md`](./UI_LOCK.md).

---

## 2. Frontend Technology Stack

> **Installed Stack:** Core libraries below are installed in `frontend/package.json` and managed through root npm workspaces.

| Category | Technology |
| --- | --- |
| UI Library | React 18 |
| Language | TypeScript (strict mode) |
| Build Tool | Vite |
| Styling | Tailwind CSS + Inter (`@fontsource/inter`) |
| UI Primitives | shadcn/ui-style Radix UI wrappers |
| Icons | Lucide React |
| Routing | React Router |
| Server State | TanStack Query |
| Client State | Zustand |
| Forms | React Hook Form |
| Validation | Zod |
| Charts | Recharts |
| HTTP Client | Axios |
| Dates & Toasts | date-fns, Sonner, cmdk |
| Testing | Vitest, React Testing Library, Playwright |

---

## 3. Complete Folder Structure

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   │   ├── images/
│   │   ├── icons/
│   │   └── fonts/
│   ├── components/
│   │   ├── ui/
│   │   ├── common/
│   │   ├── forms/
│   │   ├── tables/
│   │   ├── charts/
│   │   ├── modals/
│   │   └── feedback/
│   ├── layouts/
│   │   ├── admin/
│   │   ├── teacher/
│   │   └── student/
│   ├── modules/
│   │   ├── admissions/
│   │   ├── students/
│   │   ├── fees/
│   │   ├── staff/
│   │   ├── batches/
│   │   ├── timetable/
│   │   ├── attendance/
│   │   ├── learning/
│   │   ├── examinations/
│   │   ├── performance/
│   │   ├── communication/
│   │   └── reports/
│   ├── features/
│   │   ├── authentication/
│   │   ├── dashboard/
│   │   ├── notifications/
│   │   └── settings/
│   ├── routes/
│   ├── services/
│   ├── hooks/
│   ├── store/
│   ├── config/
│   ├── constants/
│   ├── types/
│   ├── utils/
│   ├── styles/
│   ├── providers/
│   └── tests/
├── README.md
└── UI_LOCK.md
```

### Standard Module Substructure (Inside All 12 Module Folders)

```text
<module-name>/
├── components/
├── pages/
├── hooks/
├── services/
├── types/
├── schemas/
└── tests/
```

---

## 4. Explanation of Every Folder

| Folder | Purpose |
| --- | --- |
| `public/` | Static files served directly as-is (favicon, manifest, robots, etc.). |
| `src/assets/images/` | Bundled raster/vector images (avoid decorative illustrations). |
| `src/assets/icons/` | Custom brand icons only when Lucide React does not cover a requirement. |
| `src/assets/fonts/` | Local font files (e.g., Inter) if self-hosted. |
| `src/components/ui/` | Low-level shadcn/ui primitive components. |
| `src/components/common/` | Reusable cross-module UI building blocks (`PageHeader`, `Breadcrumbs`, `StatCard`, `StatusBadge`, `ActionMenu`, `PermissionGuard`, etc.). |
| `src/components/forms/` | Shared form inputs and wrappers (`FormField`, `DatePicker`, `TimePicker`, `SelectField`, `FileUpload`). |
| `src/components/tables/` | Shared table primitives (`DataTable`, `SearchInput`, `FilterBar`, `Pagination`). |
| `src/components/charts/` | Shared Recharts wrappers (`ChartCard` and standardized chart styles). |
| `src/components/modals/` | Shared dialogs and drawers (`ConfirmDialog`, `FormDialog`, `DetailsDrawer`). |
| `src/components/feedback/` | Shared state feedback components (`EmptyState`, `ErrorState`, `LoadingSkeleton`, `NotificationToast`). |
| `src/layouts/admin/` | Role shell for Admin users (sidebar + header + content area). |
| `src/layouts/teacher/` | Role shell for Teacher users. |
| `src/layouts/student/` | Role shell for Student users. |
| `src/modules/` | The 12 isolated business domain modules (see Section 5). |
| `src/features/authentication/` | Login, logout, session restore, and password workflows. |
| `src/features/dashboard/` | Role-aware overview dashboards pulling real backend metrics. |
| `src/features/notifications/` | In-app notification center and notification bell popover. |
| `src/features/settings/` | Institute settings, dynamic branding, and profile preferences. |
| `src/routes/` | Centralized route definitions, lazy imports, and role-based route guards. |
| `src/services/` | Central Axios API client, interceptors, and error normalizer. |
| `src/hooks/` | Reusable cross-module custom React hooks (debounce, media queries, permissions). |
| `src/store/` | Shared client-side Zustand stores (auth session metadata, sidebar collapse, UI prefs). |
| `src/config/` | Runtime environment parsing (`VITE_API_BASE_URL`, app constants). |
| `src/constants/` | Shared enums, route paths, status definitions, and permission keys. |
| `src/types/` | Global/shared TypeScript interfaces (API envelope, pagination, canonical IDs). |
| `src/utils/` | Pure stateless utility functions (date, currency, formatting). |
| `src/styles/` | Global stylesheet, CSS custom properties (design tokens from `UI_LOCK.md`), Tailwind config entry. |
| `src/providers/` | Root providers (TanStack Query client, router, toast, auth context). |
| `src/tests/` | Shared test setup, helpers, and cross-module integration tests. |

### Inside Each Module (`src/modules/<module-name>/`)
- `components/` — Module-private UI components (never imported directly by other modules).
- `pages/` — Route-level page components for the module.
- `hooks/` — Module-specific React hooks and TanStack Query hooks.
- `services/` — Module API calls built on top of the central `src/services/` Axios client.
- `types/` — Module-specific TypeScript types and DTOs.
- `schemas/` — Zod validation schemas for module forms and filters.
- `tests/` — Module unit, component, and hook tests.

---

## 5. Module Ownership

| Team | Module Folder | Module Name |
| --- | --- | --- |
| **Team A (Gunesh & Tofik)** | `src/modules/admissions/` | Module 01 — Admission Management |
| **Team A (Gunesh & Tofik)** | `src/modules/students/` | Module 02 — Student Management |
| **Team A (Gunesh & Tofik)** | `src/modules/fees/` | Module 03 — Fee Management |
| **Team A (Gunesh & Tofik)** | `src/modules/staff/` | Module 04 — Staff & Teacher Management |
| **Team A (Gunesh & Tofik)** | `src/modules/batches/` | Module 05 — Batch & Class Management |
| **Team A (Gunesh & Tofik)** | `src/modules/timetable/` | Module 06 — Timetable & Scheduling |
| **Team B (Kaushal & Viraj)** | `src/modules/attendance/` | Module 07 — Attendance Management |
| **Team B (Kaushal & Viraj)** | `src/modules/learning/` | Module 08 — Learning Management |
| **Team B (Kaushal & Viraj)** | `src/modules/examinations/` | Module 09 — Examination Management |
| **Team B (Kaushal & Viraj)** | `src/modules/performance/` | Module 10 — Performance Analysis |
| **Team B (Kaushal & Viraj)** | `src/modules/communication/` | Module 11 — Communication Management |
| **Team B (Kaushal & Viraj)** | `src/modules/reports/` | Module 12 — Reports & Analytics |

---

## 6. Component Architecture

Core architectural rules (mandatory):

- Every module must remain **independent**.
- Shared components must be **reusable** and domain-agnostic.
- **Do not duplicate** components across modules.
- **Do not directly import another module's private components** (promote genuinely shared UI to `src/components/` after team review).
- Keep page components thin: delegate data fetching to `hooks/`, API calls to `services/`, validation to `schemas/`, and reusable UI to shared components.
- Never hardcode student, teacher, fee, or institute records inside components.

---

## 7. Shared Component Usage

Before creating **any** new component:
1. Check the **Shared Component Registry** in [`UI_LOCK.md`](./UI_LOCK.md#1014-shared-component-registry) (25 planned shared components including `AppSidebar`, `AppHeader`, `PageHeader`, `DataTable`, `StatCard`, `StatusBadge`, `FormField`, `ConfirmDialog`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `PermissionGuard`, etc.).
2. Check `src/components/` for existing implementations once Phase 1 begins.
3. Reuse and compose existing shared components via props rather than cloning them.
4. Changes to shared components affect both teams and require coordinated PR review.

---

## 8. Layout Architecture

All three layouts (`src/layouts/admin/`, `src/layouts/teacher/`, `src/layouts/student/`) must reuse the locked application shell defined in [`UI_LOCK.md`](./UI_LOCK.md):

- Fixed left white sidebar (`240px` expanded / `72px` collapsed).
- Fixed/sticky white top header (`64px` height).
- Light grey scrollable content canvas (`#F7F9FB`) with `24px` page padding.
- Dynamic institute logo & name at the top of the sidebar; logged-in user avatar, name, role, and logout action at the bottom.

---

## 9. Routing Conventions

- Define all routes centrally in `src/routes/` using React Router.
- Use lowercase `kebab-case` URL paths aligned with module names (e.g., `/dashboard`, `/admissions`, `/students`, `/students/:studentId`, `/fees`, `/staff`, `/batches`, `/timetable`, `/attendance`, `/learning`, `/examinations`, `/performance`, `/communication`, `/reports`, `/settings`).
- Lazy-load module pages so initial bundle size remains small.
- Protect authenticated routes with session and role guards (`PermissionGuard` / route guards).
- Provide a clean not-found (`404`) and unauthorized (`403`) experience.

---

## 10. Role-Based Navigation

- Sidebar navigation groups and labels must follow [`UI_LOCK.md`](./UI_LOCK.md#105-sidebar-navigation) (`OVERVIEW`, `PEOPLE`, `FINANCE`, `ACADEMICS`, `ATTENDANCE`, `COMMUNICATION`, `ANALYTICS`, `SYSTEM`).
- Filter menu items dynamically by the authenticated user's role and permissions.
- **Security Reminder:** Hiding a route or button in the UI is for UX only. **Backend authorization must be enforced independently of the UI.**

---

## 11. API Integration Rules

- **All** API requests must go through the centralized Axios client in `src/services/`.
- Read the API base URL strictly from `import.meta.env.VITE_API_BASE_URL` (via `src/config/`).
- Never embed backend secrets, database URLs, or private API keys in `VITE_` variables or frontend code.
- **No direct database access** from the frontend.
- Keep endpoint functions inside each module's `services/` folder.
- **All business data must eventually come from the backend.** No hardcoded student, teacher, or payment records.
- Handle token expiry, network failures, and HTTP error codes (`401`, `403`, `404`, `422`, `500`) consistently in the central interceptor.

---

## 12. State Management Rules

| State Type | Tool | Examples |
| --- | --- | --- |
| **Server State** | **TanStack Query** | Lists, details, dashboards, pagination, mutations, cache invalidation |
| **Shared Client State** | **Zustand** | Authenticated user summary, sidebar collapsed state, active UI preferences |
| **Form State** | **React Hook Form** | Form values, dirty/touched tracking, submission state |
| **URL / Filter State** | **React Router Search Params** | Active page, search query, batch/status/year filters (shareable/bookmarkable) |
| **Local UI State** | `useState` / `useReducer` | Modal open/close, active tab within a single component |

Do **not** mirror API response data into Zustand stores.

---

## 13. Form Handling Rules

- All forms must use **React Hook Form** paired with **Zod** (`zodResolver`).
- Reuse shared inputs from `src/components/forms/` (`FormField`, `DatePicker`, `TimePicker`, `SelectField`, `FileUpload`, etc.).
- Desktop layout: two-column grid where appropriate; mobile: single-column.
- Complex multi-part forms (such as Admission Forms) must use clearly separated sections or steps.
- Indicate required fields clearly and align Save/Cancel actions consistently.
- Disable submit buttons and show loading feedback while requests are in flight.

---

## 14. Validation Rules

- Define all validation schemas in the owning module's `schemas/` folder using **Zod**.
- Validate required fields, formats (email, Indian phone/WhatsApp number, URLs for external notes/Google Drive links), numeric boundaries (marks, fees, discounts, capacity), and date/time ranges.
- Display field-level error messages directly below the relevant input.
- Treat client-side validation strictly as UX — the backend must re-validate every payload.

---

## 15. Table Implementation Rules

- All data tables must use the shared `DataTable` component from `src/components/tables/` adhering to [`UI_LOCK.md`](./UI_LOCK.md#1011-table-system).
- Support search, filters (`FilterBar`), sorting where useful, server-side pagination (`Pagination`), and standardized row actions (`ActionMenu`).
- Always render consistent `LoadingSkeleton`, `EmptyState`, and `ErrorState` states.
- Use `StatusBadge` with semantic colors **and** readable text labels (never rely on color alone).

---

## 16. Chart Implementation Rules

- Build charts with **Recharts** wrapped inside the shared `ChartCard` component (`src/components/charts/`).
- Use only the locked palette tokens from [`UI_LOCK.md`](./UI_LOCK.md#102-locked-colour-system).
- Always include accessible titles, tooltips, legends, and empty-state fallbacks when no data exists.
- Keep charts responsive inside flexible containers; avoid fixed pixel widths that cause horizontal overflow.

---

## 17. Responsive Design Rules

Follow the locked breakpoints from [`UI_LOCK.md`](./UI_LOCK.md#1013-responsive-design):

- **Desktop (`>= 1280px`):** Full expanded sidebar (`240px`) and multi-column layouts.
- **Laptop (`1024px–1279px`):** Compact or collapsed sidebar (`72px`).
- **Tablet (`768px–1023px`):** Collapsible navigation and two-column card grids.
- **Mobile (`< 768px`):** Drawer navigation, single-column forms, and horizontally scrollable table containers (never page-level horizontal overflow).

---

## 18. Accessibility Requirements

- Use semantic HTML landmarks (`nav`, `main`, `header`, `button`, `label`, `table`).
- Ensure visible keyboard focus indicators on all interactive controls.
- Maintain WCAG-compliant contrast (use darker accessible foreground text variants where pastel backgrounds are used).
- Never convey status or validation errors through color alone (always include text/icon labels).
- Associate every form input with a `<label>` and wire validation errors via `aria-describedby` / `aria-invalid`.
- Provide `aria-label` on icon-only buttons and ensure adequate touch target sizes on mobile.

---

## 19. Error Handling

- Render recoverable fetch/page errors using the shared `ErrorState` component with a retry action.
- Display transient mutation failures via `NotificationToast` using safe, user-friendly messages (never raw stack traces).
- Show field-level server validation errors beneath matching form fields when returned by the API.
- Include a top-level React Error Boundary to prevent full blank-screen crashes.

---

## 20. Loading States

- Use `LoadingSkeleton` matching the target layout (cards, table rows, detail drawers) rather than jarring full-page blank screens.
- Show button-level spinners for mutation submissions (`Save`, `Submit`, `Delete`, etc.) and prevent duplicate submissions.

---

## 21. Empty States

- Every list, table, chart, and search/filter view must render the shared `EmptyState` component when no records are returned.
- Differentiate between *no records created yet* (offer primary action if permitted) and *no results match current filters* (offer a clear filters action).
- Never populate empty UI with fake/dummy placeholder rows.

---

## 22. File Naming Conventions

| Artifact | Convention | Example |
| --- | --- | --- |
| Folders | `kebab-case` | `student-profile/`, `fee-management/` |
| React Component files | `PascalCase.tsx` | `StudentTable.tsx`, `StatCard.tsx` |
| Hooks | `useCamelCase.ts` | `useStudents.ts`, `useDebounce.ts` |
| Services, Utils, Schemas, Types, Constants | `camelCase.ts` or descriptive `kebab-case.ts` | `studentService.ts`, `studentSchema.ts` |
| Test files | Matching source filename + `.test.ts(x)` | `StudentTable.test.tsx` |

---

## 23. Component Naming Conventions

| Element | Convention | Example |
| --- | --- | --- |
| Components | `PascalCase` | `StudentProfileCard`, `PageHeader` |
| Functions | `camelCase` | `calculateAttendancePercentage` |
| Variables | `camelCase` | `selectedBatchId`, `isSubmitting` |
| Constants | `UPPER_SNAKE_CASE` | `DEFAULT_PAGE_SIZE`, `API_TIMEOUT_MS` |
| Folders | `kebab-case` | `components/`, `question-papers/` |
| React Hooks | `useCamelCase` | `useAuthSession`, `useFeeSummary` |
| Types & Interfaces | `PascalCase` | `StudentRecord`, `ApiResponse<T>` |

---

## 24. TypeScript Conventions

- Keep strict mode enabled when TypeScript is initialized in Phase 1.
- Avoid `any`; prefer `unknown` with type narrowing or explicit generics.
- Export shared domain IDs (`studentId`, `teacherId`, `batchId`, etc.) and common API envelopes from `src/types/`.
- Derive form input types from Zod schemas (`z.infer<typeof schema>`) to avoid drift between runtime validation and static types.
- Use explicit return types on exported service functions and utility helpers.

---

## 25. Import Conventions

- Configure path alias `@/` pointing to `src/` in Phase 1.
- Order imports consistently:
  1. External libraries (`react`, `@tanstack/react-query`, `lucide-react`, etc.)
  2. Internal shared aliases (`@/components/...`, `@/hooks/...`, `@/services/...`, `@/types/...`, `@/utils/...`)
  3. Relative imports within the **same** module (`./components/...`, `../schemas/...`)
- **Forbidden:** Cross-module imports of private internals (e.g., `import { FeeModal } from '@/modules/fees/components/FeeModal'` inside `modules/students/`).

---

## 26. Testing Guidelines

- Place module-specific tests inside `src/modules/<module-name>/tests/`.
- Place shared component/utility tests inside `src/tests/`.
- Focus tests on user-visible behavior: form validation, loading/empty/error states, role-based visibility, and table/filter interactions.
- Use deterministic test fixtures *strictly inside test files* — never ship dummy data inside application source code.

---

## 27. Git Collaboration Guidelines

Follow the root branching, PR, and commit conventions in [Root `README.md`](../README.md#19-github-collaboration-workflow):

- Branch from `develop`; never push directly to `main`.
- Keep PRs small, focused, and tagged with the relevant module.
- Coordinate any changes to `src/components/`, `src/layouts/`, `src/routes/`, `src/styles/`, or `UI_LOCK.md` with the entire team.
- Do not commit `.env`, `node_modules/`, or `dist/`.

---

## 28. Instructions for Adding a New Module

A new module beyond the locked 12 requires team approval first. Once approved:

1. Document ownership, dependencies, and shared identifiers in root [`README.md`](../README.md).
2. Create `src/modules/<module-name>/` in `kebab-case` with all 7 standard folders: `components/`, `pages/`, `hooks/`, `services/`, `types/`, `schemas/`, `tests/`.
3. Register its routes and permission keys in `src/routes/` and `src/constants/`.
4. Add its sidebar entry in accordance with [`UI_LOCK.md`](./UI_LOCK.md).
5. Build all screens using existing shared components and design tokens.
6. Update this `frontend/README.md` module ownership table.

---

## 29. Instructions for AI Coding Assistants

Before starting **any** frontend task, every AI coding assistant **must** read:
1. Root [`README.md`](../README.md)
2. [`frontend/README.md`](./README.md) (this file)
3. [`frontend/UI_LOCK.md`](./UI_LOCK.md)

Then:
- Understand the assigned module and verify team ownership.
- Check the Shared Component Registry in `UI_LOCK.md` and existing `src/components/`.
- Check agreed API contracts and shared identifiers.
- Follow the approved architecture and locked UI design system.
- Modify only relevant files; do not modify unrelated modules.
- Do not redesign existing pages or introduce module-specific color themes.
- Do not introduce unnecessary dependencies.
- Do not create duplicate functionality or components.
- Do not introduce dummy production data or hardcoded credentials.
- Do not change the technology stack independently.
- Report shared file changes and cross-module integration dependencies.
- Verify completed work before reporting success.

---

## 30. Mandatory `UI_LOCK.md` Compliance

[`frontend/UI_LOCK.md`](./UI_LOCK.md) is **STATUS: LOCKED (UI VERSION: 2.0)**.

Every frontend developer and AI coding assistant must comply with every rule inside `UI_LOCK.md`, including color tokens, typography, layout dimensions, sidebar/header structure, button/form/table patterns, modal/drawer rules, responsive breakpoints, and the shared component registry. No module may override global design tokens or introduce custom themes without formal team approval and a version update in `UI_LOCK.md`.
