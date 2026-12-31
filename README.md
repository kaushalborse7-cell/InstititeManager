# Institute Management System

> **Project Phase:** Active Module Implementation — Modules 07, 08 & 09 Complete (UI Lock v2.0)  
> **Status:** Shared frontend shell (UI Lock v2.0), Cloudflare Workers + D1 backend, and full-stack implementations for **Module 07 (Attendance — 17 endpoints)**, **Module 08 (Learning — 37 endpoints)**, and **Module 09 (Examinations — 24 endpoints)** are implemented. **Module 10 (Performance Analysis — 18 read-only endpoints)**, **Module 11 (Communication Management — 53 endpoints, Manual WhatsApp Click-to-Chat)**, and **Module 12 (Reports & Analytics — 36 APIs + native PDF/XLSX exports)** backends are implemented (frontend landing shells pending). Remaining modules (01–06) have frontend landing shells and D1 schema migrations ready.  
> **Quick Links:** [Frontend Architecture Guide](./frontend/README.md) · [Backend API Guide](./backend/README.md) · [Database Guide](./database/README.md) · [Locked UI Design System (`UI_LOCK.md` v2.0)](./frontend/UI_LOCK.md) · [Frontend Development Guide](./docs/FRONTEND_DEVELOPMENT.md) · [Component Registry](./docs/COMPONENT_REGISTRY.md) · [Module Integration Guide](./docs/MODULE_INTEGRATION.md) · [Team Workflow](./docs/TEAM_WORKFLOW.md) · [Environment Template](./.env.example)

---

## Table of Contents

1. [Project Title](#1-project-title)
2. [Project Overview](#2-project-overview)
3. [Business Objective](#3-business-objective)
4. [Target Users](#4-target-users)
5. [Project Scope](#5-project-scope)
6. [Complete List of 12 Modules](#6-complete-list-of-12-modules)
7. [Module-Wise Feature Breakdown](#7-module-wise-feature-breakdown)
8. [Team Member Responsibilities](#8-team-member-responsibilities)
9. [User Roles and Permissions](#9-user-roles-and-permissions)
10. [Business Workflows](#10-business-workflows)
11. [Proposed Technology Stack](#11-proposed-technology-stack)
12. [Repository Structure](#12-repository-structure)
13. [Purpose of Every Root Directory](#13-purpose-of-every-root-directory)
14. [System Architecture](#14-system-architecture)
15. [Frontend and Backend Communication](#15-frontend-and-backend-communication)
16. [Module Dependencies](#16-module-dependencies)
17. [Shared Data Ownership](#17-shared-data-ownership)
18. [Environment Configuration](#18-environment-configuration)
19. [GitHub Collaboration Workflow](#19-github-collaboration-workflow)
20. [Branch Naming Conventions](#20-branch-naming-conventions)
21. [Commit Message Conventions](#21-commit-message-conventions)
22. [Pull Request Guidelines](#22-pull-request-guidelines)
23. [Coding Standards](#23-coding-standards)
24. [Security Guidelines](#24-security-guidelines)
25. [Testing Requirements](#25-testing-requirements)
26. [Development Phases](#26-development-phases)
27. [Future AI Integration](#27-future-ai-integration)
28. [Current Development Status](#28-current-development-status)
29. [Definition of Done](#29-definition-of-done)
30. [Related Documentation & AI Assistant Rules](#30-related-documentation--ai-assistant-rules)

---

## 1. Project Title

**Institute Management System** — A commercial-grade, modular web platform designed for coaching institutes to streamline daily academic, administrative, financial, and parent-communication operations.

---

## 2. Project Overview

The Institute Management System is a collaborative monorepo project built by four developers (Team A and Team B) using GitHub and AI-assisted development workflows. The platform will replace fragmented spreadsheets, paper registers, and ad-hoc messaging with a unified, role-based system tailored specifically to coaching institutes.

> **Planned vs. Implemented Notice:** Everything described under modules, architecture, APIs, workflows, and UI screens represents **planned functionality** for future phases. Only the **Phase 0 repository foundation, empty directory scaffolding, configuration templates, and governance documentation** exist today.

---

## 3. Business Objective

To deliver a professional, scalable, responsive, and easy-to-use Institute Management System suitable for commercial deployment to real coaching institutes. The platform aims to simplify:

- Student admissions and onboarding
- Student profile and document administration
- Fee collection, instalments, receipts, and recovery
- Teacher and staff management
- Batch, subject, and classroom management
- Conflict-free lecture and exam scheduling
- Daily and lecture-wise attendance tracking
- Learning material sharing, homework, and doubt resolution
- Examinations, question papers, marks entry, and result publication
- Student and batch performance monitoring
- Automated parent communication via WhatsApp
- Actionable operational and academic reports and analytics

Core engineering priorities are **simplicity, usability, maintainability, performance, and design consistency** across all 12 modules.

---

## 4. Target Users

| User Group | Primary Interaction Mode | Core Needs |
| --- | --- | --- |
| **Institute Administrators** | Web application (`ADMIN` role) | End-to-end control over admissions, students, fees, staff, batches, timetable, attendance, exams, communication, reports, and institute settings. |
| **Teachers & Faculty** | Web application (`TEACHER` role) | Managing assigned batches and subjects, marking attendance, sharing notes and homework, handling doubts, running exams, entering marks, and tracking student performance. |
| **Students** | Web application (`STUDENT` role) | Viewing timetable, attendance, study materials, homework, submissions, exam results, performance trends, notices, fee information, and asking doubts. |
| **Parents / Guardians** | **WhatsApp notifications only** (no separate login portal) | Receiving timely alerts for absences, exam results, fee reminders, announcements, and parent-teacher meetings (PTMs) on one primary WhatsApp number per student. |

---

## 5. Project Scope

### In Scope (Planned Across Phases 1–9)

- 12 cohesive functional modules split evenly between Team A and Team B.
- Three authenticated web portals/layouts: Admin, Teacher, and Student.
- Dynamic institute branding (logo, name, settings — no hardcoded institute identity).
- WhatsApp-based parent notification pipeline (no separate parent portal).
- Conflict detection in scheduling (teacher, classroom, and batch conflicts).
- Audit-friendly financial, attendance, and examination workflows.
- PDF and Excel report exports.
- Independent Python/FastAPI AI microservice reserved for optional future enhancements (Phase 10).

### Out of Scope for Phase 0

- Functional module development and UI pages.
- Dashboard screens or dummy data.
- Backend API implementation.
- Database schemas, migrations, or seed scripts.
- AI/ML feature implementation.
- Package installation or framework initialization.
- Git branch creation, commits, or pushes.

---

## 6. Complete List of 12 Modules

All modules below are currently **Planned (Not Started)**.

| # | Module | Folder (`frontend/src/modules/`) | Owner Team | Status |
| --- | --- | --- | --- | --- |
| 01 | Admission Management | `admissions/` | Team A (Gunesh & Tofik) | Planned |
| 02 | Student Management | `students/` | Team A (Gunesh & Tofik) | Planned |
| 03 | Fee Management | `fees/` | Team A (Gunesh & Tofik) | Planned |
| 04 | Staff & Teacher Management | `staff/` | Team A (Gunesh & Tofik) | Planned |
| 05 | Batch & Class Management | `batches/` | Team A (Gunesh & Tofik) | Planned |
| 06 | Timetable & Scheduling | `timetable/` | Team A (Gunesh & Tofik) | Planned |
| 07 | Attendance Management | `attendance/` | Team B (Kaushal & Viraj) | **Implemented** (FE + BE, 17 APIs) |
| 08 | Learning Management | `learning/` | Team B (Kaushal & Viraj) | **Implemented** (FE + BE, 37 APIs) |
| 09 | Examination Management | `examinations/` | Team B (Kaushal & Viraj) | **Implemented** (FE + BE, 24 APIs) |
| 10 | Performance Analysis | `performance/` | Team B (Kaushal & Viraj) | **Backend Implemented** (18 APIs; FE shell pending) |
| 11 | Communication Management | `communication/` | Team B (Kaushal & Viraj) | **Backend Implemented** (53 APIs, Manual WhatsApp; FE shell pending) |
| 12 | Reports & Analytics | `reports/` | Team B (Kaushal & Viraj) | **Backend Implemented** (36 APIs + PDF/XLSX; FE shell pending) |

---

## 7. Module-Wise Feature Breakdown

> Every feature listed below is **planned** for future implementation phases.

### Team A Modules (Modules 01–06)

#### Module 01 — Admission Management (`admissions/`)
- Admission enquiries
- Enquiry follow-ups
- Demo lecture booking
- Student registration
- Admission forms
- Document collection
- Batch allocation
- Admission confirmation

#### Module 02 — Student Management (`students/`)
- Student profiles
- Personal information
- Academic information
- Student documents
- Student login
- Parent and guardian details (including one primary WhatsApp notification number per student by default)
- Student status
- Student history

#### Module 03 — Fee Management (`fees/`)
- Fee structures
- Fee plans
- Instalments
- Discounts
- Payment collection
- Payment history
- Receipt generation
- Outstanding dues
- Fee recovery
- Payment reminders

#### Module 04 — Staff & Teacher Management (`staff/`)
- Teacher profiles
- Staff information
- Subject assignments
- Batch assignments
- Leave management
- Teacher availability
- Staff access permissions

#### Module 05 — Batch & Class Management (`batches/`)
- Batch creation
- Class management
- Subject management
- Classroom management
- Room number allocation
- Seating capacity
- Student allocation
- Academic year management

#### Module 06 — Timetable & Scheduling (`timetable/`)
- Lecture scheduling
- Teacher scheduling
- Classroom scheduling
- Exam scheduling
- Timetable management
- Teacher conflict detection
- Classroom conflict detection
- Batch conflict detection

### Team B Modules (Modules 07–12)

#### Module 07 — Attendance Management (`attendance/`)
- Daily attendance
- Lecture-wise attendance
- Present, absent, and late status
- Attendance corrections (10–15 minute correction window)
- Attendance history
- Attendance percentage
- Absence notifications
- Attendance summaries

#### Module 08 — Learning Management (`learning/`)
- Study materials
- Notes sharing through external links
- Google Drive links
- Homework creation
- Homework submissions
- Assignment tracking
- Student doubts
- Teacher responses
- Learning notifications

#### Module 09 — Examination Management (`examinations/`)
- Test creation
- Examination details
- Subject selection
- Total marks and passing marks
- Theory examinations
- MCQ examinations
- Manual question paper creation
- Question paper generation
- Marks entry
- Result publication
- Result notifications

#### Module 10 — Performance Analysis (`performance/`)
- Student progress
- Subject-wise performance
- Examination comparisons
- Attendance trends
- Score analysis
- Performance history
- Batch-wise performance
- Progress reports

#### Module 11 — Communication Management (`communication/`)
- WhatsApp integration
- Attendance alerts
- Result notifications
- Fee reminders
- General announcements
- Batch-wise notices
- Individual notifications
- Parent-teacher meetings
- PTM scheduling
- Scheduled reminders
- Notification history
- Delivery status

#### Module 12 — Reports & Analytics (`reports/`)
- Fee collection reports
- Outstanding fee reports
- Attendance reports
- Examination reports
- Academic reports
- Student reports
- Batch reports
- Teacher reports
- Dashboard analytics
- PDF and Excel exports

---

## 8. Team Member Responsibilities

**LOCKED OWNERSHIP:** Module ownership is fixed at the team level below. Do not independently redistribute modules between teams or developers.

| Team | Developers | Owned Modules | Primary Focus Area |
| --- | --- | --- | --- |
| **Team A** | **Gunesh & Tofik** | Modules 01–06 (`admissions`, `students`, `fees`, `staff`, `batches`, `timetable`) | Core institute master data, onboarding, finance, staffing, batches, and scheduling |
| **Team B** | **Kaushal & Viraj** | Modules 07–12 (`attendance`, `learning`, `examinations`, `performance`, `communication`, `reports`) | Academic execution, assessments, analytics, parent communication, and reporting |

**Shared Responsibilities (Team A + Team B):**
- Repository configuration, root documentation, and environment standards.
- Shared UI design system (`frontend/UI_LOCK.md`) and shared component registry.
- Shared API contracts, database schema agreements, and authentication/authorization rules.
- Cross-module integration, pull request reviews, and release quality gates.

---

## 9. User Roles and Permissions

The system enforces three primary login roles. **All authorization checks must be enforced on the backend independently of UI visibility.**

| Role | Access Scope |
| --- | --- |
| **ADMIN** | Complete institute management: admissions, students, fees, teachers, batches, timetable, attendance, examinations, communication, reports, and institute settings. |
| **TEACHER** | Assigned batches, assigned subjects, personal timetable, attendance marking, notes sharing, homework management, examination management, marks entry, student performance, doubt management, and authorised announcements. |
| **STUDENT** | Personal dashboard, personal profile, timetable, attendance, study materials, homework, submissions, examination results, performance, notices, fee information, and doubts. |

### Parent Access Policy

- Parents **do not** have a separate login portal.
- All parent communication is delivered via **WhatsApp**.
- Each student record maintains parent and guardian contact details with **one primary WhatsApp notification number per student by default**.

---

## 10. Business Workflows

### 10.1 Admission Workflow

```mermaid
flowchart LR
  A["Enquiry"] --> B["Follow-up"]
  B --> C["Demo Booking"]
  C --> D["Admission Form"]
  D --> E["Student Registration"]
  E --> F["Batch Allocation"]
  F --> G["Fee Plan Assignment"]
  G --> H["Student Login Activation"]
```

### 10.2 Attendance Workflow

```mermaid
flowchart LR
  A["Teacher Selects Batch & Lecture"] --> B["Marks Attendance"]
  B --> C["Submits Attendance"]
  C --> D["Correction Window (10-15 min)"]
  D --> E["Recheck Absence Status"]
  E --> F["Send WhatsApp Alert to Eligible Parents"]
  F --> G["Store Delivery Status"]
```

### 10.3 Examination Workflow

```mermaid
flowchart LR
  A["Create Examination"] --> B["Select Batch & Subject"]
  B --> C["Define Type (Theory/MCQ)"]
  C --> D["Define Total & Passing Marks"]
  D --> E["Prepare Question Paper"]
  E --> F["Conduct Examination"]
  F --> G["Enter Marks"]
  G --> H["Verify Marks"]
  H --> I["Publish Results"]
  I --> J["Schedule Parent Notification"]
```

### 10.4 Fee Workflow

```mermaid
flowchart LR
  A["Assign Fee Plan"] --> B["Apply Authorised Discount"]
  B --> C["Create Instalments"]
  C --> D["Collect Payment"]
  D --> E["Generate Receipt"]
  E --> F["Update Outstanding Amount"]
  F --> G["Schedule Eligible Reminders"]
```

### 10.5 Learning Workflow

```mermaid
flowchart LR
  A["Teacher Selects Batch & Subject"] --> B["Adds Study Material Link"]
  B --> C["Publishes Material"]
  C --> D["Students Receive Notification"]
  D --> E["Students Access Learning Material"]
```

---

## 11. Proposed Technology Stack

> **Documentation Only:** None of the frameworks or packages listed below are installed or initialized in Phase 0.

### Frontend (Planned)
- **Core:** React, TypeScript, Vite
- **Styling & UI:** Tailwind CSS, shadcn/ui, Lucide React
- **Routing:** React Router
- **State & Data Fetching:** TanStack Query (server state), Zustand (shared client state), Axios (HTTP client)
- **Forms & Validation:** React Hook Form, Zod
- **Data Visualization:** Recharts

### Backend (Planned)
- **Runtime & Framework:** Node.js, Express.js, TypeScript
- **Database & ORM:** PostgreSQL, Prisma ORM
- **API Style:** REST APIs

### AI Service (Planned — Future Phase)
- **Language & Framework:** Python, FastAPI
- **Deployment Model:** Independent microservice invoked by the backend for future AI capabilities

### Tooling & Version Control
- Git, GitHub
- npm workspaces (where applicable in later phases)

*No conflicting technology stack was found in the existing repository (the workspace was empty at Phase 0 start).*

---

## 12. Repository Structure

```text
institute-management-system/
├── frontend/                  # Planned React + TypeScript + Vite web app (scaffolding + docs)
│   ├── public/                # Static public assets (empty, .gitkeep)
│   ├── src/                   # Frontend source directories (empty, .gitkeep)
│   │   ├── assets/            # images/, icons/, fonts/
│   │   ├── components/        # ui/, common/, forms/, tables/, charts/, modals/, feedback/
│   │   ├── layouts/           # admin/, teacher/, student/
│   │   ├── modules/           # 12 isolated business modules (each with 7 standard subfolders)
│   │   ├── features/          # authentication/, dashboard/, notifications/, settings/
│   │   ├── routes/            # Route definitions and role guards
│   │   ├── services/          # Central API client and cross-cutting services
│   │   ├── hooks/             # Shared custom React hooks
│   │   ├── store/             # Shared Zustand stores
│   │   ├── config/            # Environment and app configuration
│   │   ├── constants/         # Shared constants and enums
│   │   ├── types/             # Shared TypeScript types
│   │   ├── utils/             # Shared pure utility helpers
│   │   ├── styles/            # Global CSS variables and Tailwind entry
│   │   ├── providers/         # React context/query/theme providers
│   │   └── tests/             # Shared frontend tests and test utilities
│   ├── README.md              # Frontend architecture & developer guide
│   └── UI_LOCK.md             # Locked UI design system specification (v1.0)
├── backend/                   # Planned Node.js + Express + TypeScript API (empty, .gitkeep)
├── ai-service/                # Planned Python + FastAPI AI service (empty, .gitkeep)
├── database/                  # Planned Prisma schema, migrations, DB docs (empty, .gitkeep)
├── docs/                      # Planned shared specs, API contracts, ADRs (empty, .gitkeep)
├── scripts/                   # Planned maintenance, build, and dev scripts (empty, .gitkeep)
├── .env.example               # Safe environment variable template
├── .gitignore                 # Root Git ignore rules
├── package.json               # Minimal private monorepo root metadata
└── README.md                  # This document
```

This is a **single monorepo**. Do not create nested project roots or initialize separate Git repositories inside any subdirectory.

---

## 13. Purpose of Every Root Directory

| Directory / File | Purpose | Phase 0 Status |
| --- | --- | --- |
| `frontend/` | Web client application for Admin, Teacher, and Student portals. | Empty folder tree + `README.md` + `UI_LOCK.md` |
| `backend/` | REST API server handling business logic, auth, RBAC, and integrations (WhatsApp, storage). | Empty (`.gitkeep`) |
| `ai-service/` | Independent Python/FastAPI service for optional future AI enhancements. | Empty (`.gitkeep`) |
| `database/` | Database schema definitions, migration history, ERD documentation, and future Prisma assets. | Empty (`.gitkeep`) |
| `docs/` | Cross-team technical documentation: API contracts, architecture decision records (ADRs), and QA guides. | Empty (`.gitkeep`) |
| `scripts/` | Automation, validation, backup, and developer utility scripts. | Empty (`.gitkeep`) |
| `.gitignore` | Prevents secrets, dependencies, build artifacts, caches, and OS files from being committed. | Created |
| `.env.example` | Safe placeholder template for environment configuration across all services. | Created |
| `package.json` | Minimal private root manifest (`version: 0.1.0`, no app scripts or dependencies yet). | Created |
| `README.md` | Master project documentation, governance, ownership, workflows, and roadmap. | Created |

---

## 14. System Architecture

```mermaid
flowchart TD
  subgraph Clients["Client Layer"]
    Web["Web Browser (Admin / Teacher / Student)"]
    Parents["Parents (WhatsApp Only - No Login Portal)"]
  end

  subgraph FrontendApp["frontend/ (Planned)"]
    ReactApp["React + TypeScript + Vite SPA"]
  end

  subgraph BackendApp["backend/ (Planned)"]
    ExpressAPI["Node.js + Express REST API"]
    AuthRBAC["Authentication & RBAC Middleware"]
    Notifier["Notification & Scheduler Service"]
  end

  subgraph DataLayer["Data & External Services (Planned)"]
    Postgres["PostgreSQL (via Prisma ORM)"]
    Storage["File Storage (Local / Cloud)"]
    WhatsApp["WhatsApp Business API"]
  end

  subgraph AIService["ai-service/ (Optional Phase 10)"]
    FastAPI["Python + FastAPI Service"]
  end

  Web --> ReactApp
  ReactApp -->|"HTTPS JSON (Axios)"| ExpressAPI
  ExpressAPI --> AuthRBAC
  AuthRBAC --> Postgres
  ExpressAPI --> Storage
  ExpressAPI --> Notifier
  Notifier -->|"Delivery Status Webhooks"| ExpressAPI
  Notifier --> WhatsApp
  WhatsApp --> Parents
  ExpressAPI -.->|"Internal API (Future)"| FastAPI
```

---

## 15. Frontend and Backend Communication

- The frontend communicates **exclusively** with the backend via versioned REST APIs (e.g., `/api/v1/...`) through a single centralized Axios client.
- **No direct database access** from the frontend is permitted under any circumstance.
- All requests use JSON payloads (except multipart file uploads where explicitly defined).
- Authentication tokens and session handling must follow server-approved security standards (details finalized in Phase 2).
- Standardized error responses and pagination contracts must be agreed upon by both teams in `docs/` before parallel module development begins (Phase 3).
- Backend APIs are the single source of truth for validation, calculations (fees, attendance %, grades), and permission checks.

---

## 16. Module Dependencies

```mermaid
flowchart LR
  Students["02 Students"]
  Staff["04 Staff & Teachers"]
  Batches["05 Batches & Classes"]
  Timetable["06 Timetable"]
  Fees["03 Fees"]
  Admissions["01 Admissions"]
  Attendance["07 Attendance"]
  Learning["08 Learning"]
  Exams["09 Examinations"]
  Performance["10 Performance"]
  Comm["11 Communication"]
  Reports["12 Reports & Analytics"]

  Admissions --> Students
  Admissions --> Batches
  Admissions --> Fees
  Batches --> Staff
  Timetable --> Batches
  Timetable --> Staff
  Attendance --> Students
  Attendance --> Batches
  Attendance --> Staff
  Attendance --> Timetable
  Learning --> Students
  Learning --> Staff
  Learning --> Batches
  Exams --> Students
  Exams --> Staff
  Exams --> Batches
  Exams --> Timetable
  Performance --> Attendance
  Performance --> Exams
  Comm --> Students
  Comm --> Attendance
  Comm --> Fees
  Comm --> Exams
  Reports --> Students
  Reports --> Staff
  Reports --> Batches
  Reports --> Fees
  Reports --> Attendance
  Reports --> Exams
  Reports --> Performance
```

### Explicit Dependency Rules
- **Student Management** is the source of student identity.
- **Staff Management** is the source of teacher/staff identity.
- **Batch Management** is the source of batch, room, classroom capacity, and subject data.
- **Timetable Management** is the source of scheduled lectures and exam schedules.
- **Fee Management** is the source of payment, receipt, and outstanding balance data.
- **Attendance Management** consumes: Students, Batches, Teachers, and Timetable.
- **Learning Management** consumes: Students, Teachers, Batches, and Subjects.
- **Examination Management** consumes: Students, Teachers, Batches, Subjects, and Examination schedules.
- **Performance Analysis** consumes: Attendance and Examination results.
- **Communication Management** consumes: Student and parent contacts, Attendance events, Fee events, Published results, and Notices.
- **Reports & Analytics** consumes authorised data from all relevant modules.

---

## 17. Shared Data Ownership

Every entity must have a **single owning module**. Dependent modules must reference canonical IDs via agreed API contracts and **never duplicate student, teacher, or batch records**.

### Canonical Shared Identifiers

| Identifier | Owning Module | Description |
| --- | --- | --- |
| `instituteId` | Institute / Settings (Core) | Identifies the institute/tenant for dynamic branding and data isolation. |
| `academicYearId` | Module 05 — Batch & Class Management | Identifies the active or historical academic session/year. |
| `studentId` | Module 02 — Student Management | Canonical unique identifier for a student. |
| `staffId` | Module 04 — Staff & Teacher Management | Canonical unique identifier for any staff member. |
| `teacherId` | Module 04 — Staff & Teacher Management | Canonical unique identifier for a teaching staff profile. |
| `batchId` | Module 05 — Batch & Class Management | Canonical unique identifier for a student batch. |
| `subjectId` | Module 05 — Batch & Class Management | Canonical unique identifier for a subject. |
| `classroomId` | Module 05 — Batch & Class Management | Canonical unique identifier for a physical/virtual classroom. |
| `lectureId` | Module 06 — Timetable & Scheduling | Canonical unique identifier for a scheduled lecture slot. |
| `examinationId` | Module 09 — Examination Management | Canonical unique identifier for an exam or test. |
| `paymentId` | Module 03 — Fee Management | Canonical unique identifier for a recorded fee payment/transaction. |

Both teams must review and agree on shared API contracts and payload schemas before integrating across module boundaries.

---

## 18. Environment Configuration

Use [`.env.example`](./.env.example) as the canonical reference for environment variable names.

Key variable groups defined in `.env.example`:
- **Frontend API URL:** `VITE_API_BASE_URL` (public to the browser bundle).
- **Backend Server:** `NODE_ENV`, `BACKEND_PORT`.
- **Database:** `DATABASE_URL` (PostgreSQL connection string placeholder).
- **Authentication:** `AUTH_JWT_SECRET`, `AUTH_ACCESS_TOKEN_EXPIRY`, `AUTH_REFRESH_TOKEN_EXPIRY`.
- **AI Service:** `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`.
- **WhatsApp API:** `WHATSAPP_API_BASE_URL`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.
- **Storage:** `STORAGE_PROVIDER`, `STORAGE_BUCKET`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`.

**Strict Rule:** Never prefix backend secrets, database credentials, JWT secrets, or third-party API tokens with `VITE_`. Never commit `.env` files to Git.

---

## 19. GitHub Collaboration Workflow

1. Sync local `develop` with the remote repository before starting any task.
2. Create a focused feature branch from `develop`.
3. Implement and verify only the assigned scope.
4. Push the feature branch and open a Pull Request (PR) targeting `develop`.
5. Request review from a teammate (and from the other team if shared files/contracts are touched).
6. Resolve all review comments and verify checks pass before merging.
7. Promote verified milestones from `develop` to `main` via release PRs only.

**Important Rules:**
- **Do not push directly to `main`.**
- Do not modify another team's module without prior coordination.
- Coordinate edits to shared components, root configuration, `UI_LOCK.md`, and API contracts.
- Never commit `node_modules/`, `.env`, or generated build directories.
- Always keep dependency lockfiles under version control once packages are initialized in Phase 1+.

*Note: No Git branches, commits, or pushes are created during Phase 0.*

---

## 20. Branch Naming Conventions

| Branch | Purpose |
| --- | --- |
| `main` | Stable, production-ready release branch (protected). |
| `develop` | Shared integration branch where completed feature PRs merge. |
| `feature/<developer>-<short-scope>` | Feature development branched from `develop`. |
| `fix/<short-scope>` | Bug fixes branched from `develop`. |
| `docs/<short-scope>` | Documentation-only updates. |

**Feature Branch Naming Examples (illustrative only):**
- `feature/gunesh-admissions`
- `feature/tofik-fees`
- `feature/kaushal-attendance`
- `feature/viraj-examinations`

*These examples illustrate naming format only and do not assign individual ownership beyond the locked two-person team boundaries.*

---

## 21. Commit Message Conventions

Use Conventional Commits with short, imperative descriptions:

| Type | Example |
| --- | --- |
| `feat:` | `feat: add student registration form` |
| `fix:` | `fix: resolve attendance validation` |
| `docs:` | `docs: update frontend documentation` |
| `refactor:` | `refactor: simplify fee calculation` |
| `style:` | `style: align table spacing` |
| `test:` | `test: add examination validation tests` |
| `chore:` | `chore: update project configuration` |

---

## 22. Pull Request Guidelines

- Keep each PR focused on **one cohesive task**.
- Include a clear summary of changes, linked module/issue, and screenshots for UI work.
- Confirm compliance with [`frontend/UI_LOCK.md`](./frontend/UI_LOCK.md) for any frontend change.
- Explicitly call out any changes to shared components, shared types, routes, environment variables, or API contracts.
- Confirm no hardcoded dummy production records or secrets were introduced.
- Obtain at least one peer approval before merging into `develop`.

---

## 23. Coding Standards

- Follow strict TypeScript typing once codebases are initialized (no unapproved `any`).
- Keep modules cohesive and independent; respect module boundaries.
- Follow naming conventions documented in [`frontend/README.md`](./frontend/README.md).
- Avoid duplicate helpers, duplicate components, and dead code.
- Keep business logic out of presentational UI components.
- Validate all external inputs on both client (UX) and server (security/integrity).
- Prefer small, readable, well-named functions over monolithic files.

---

## 24. Security Guidelines

- **Secrets Management:** Never commit `.env` files, API keys, passwords, or private tokens. Never expose server secrets via `VITE_` variables.
- **Backend Authorization:** Enforce RBAC (`ADMIN`, `TEACHER`, `STUDENT`) and ownership checks on every backend endpoint — UI hiding is never security.
- **Data Integrity & Auditability:** Protect financial records, published examination results, and historical attendance from unsafe permanent deletion (prefer soft-archive, cancellation, or audit logs).
- **Input Validation:** Sanitize and validate all request payloads, query params, URL links (e.g., Google Drive/study material links), and file uploads.
- **Parent Privacy:** Deliver parent notifications only to the verified primary WhatsApp number per student and respect notification eligibility rules.
- **Least Privilege:** Teachers only access assigned batches/subjects; students only access their own records.

---

## 25. Testing Requirements

When implementation begins (Phase 1+):

- **Unit Tests:** Critical pure logic (fee/instalment calculations, discount rules, attendance percentages, conflict detection, Zod schemas).
- **Component & Integration Tests:** Forms, validation feedback, table filtering/pagination, role-gated views, and error/loading/empty states.
- **API & Contract Tests:** Authentication, authorization (negative role tests), CRUD flows, and cross-module data contracts.
- **End-to-End Tests (Phase 8):** Critical workflows (Admission, Attendance + correction window, Fee collection + receipt, Examination + result publication).

*No test runner is installed during Phase 0.*

---

## 26. Development Phases

| Phase | Description | Status |
| --- | --- | --- |
| **Phase 0** | Repository foundation, directory scaffolding, root configs, and governance documentation | **Complete** |
| **Phase 1** | Frontend initialization and shared design system (`UI_LOCK.md` tokens & shared components) | **Complete** |
| **Phase 2** | Authentication, role permissions, and Admin/Teacher/Student application layouts | Not Started |
| **Phase 3** | Shared database schema and cross-team API contracts | Not Started |
| **Phase 4** | Parallel module development by Team A and Team B | Not Started |
| **Phase 5** | Cross-module integration | Not Started |
| **Phase 6** | WhatsApp integration and scheduled notifications | Not Started |
| **Phase 7** | Reports and analytics integration (incl. PDF & Excel exports) | Not Started |
| **Phase 8** | Testing, security hardening, and performance optimization | Not Started |
| **Phase 9** | Deployment and production configuration | Not Started |
| **Phase 10** | Optional AI enhancements (`ai-service/`) | Not Started |

---

## 27. Future AI Integration

The `ai-service/` directory is reserved for an **independent Python + FastAPI microservice** planned for Phase 10 (optional). Potential future use cases include:

- Assisted question paper generation for examinations (Module 09)
- Intelligent performance insights and at-risk student indicators (Module 10)
- Smart enquiry follow-up or communication drafting assistance (Modules 01 & 11)

The core Institute Management System must remain **100% functional without the AI service** running. No AI features or packages are added in Phase 0.

---

## 28. Current Development Status

**Current Phase:** Active Module Implementation — Modules 07, 08 & 09 Complete (UI Lock v2.0)

**Implemented:**
- npm workspace monorepo (`frontend/`, `backend/`, `database/`) with Cloudflare Workers + D1 (`wrangler.jsonc`, `database/d1/migrations/000–021`).
- React 18 + TypeScript + Vite + Tailwind CSS + Radix/shadcn-style primitives + Lucide React + React Router + TanStack Query + Zustand + React Hook Form + Zod + Recharts + Axios + date-fns + Sonner.
- UI Lock v2.0 design system ([`frontend/UI_LOCK.md`](./frontend/UI_LOCK.md)): soft green monochrome identity, subtle mint gradient background, accordion sidebar navigation, glass surfaces/tables/drawers/notifications, filter drawers & removable chips.
- Shared `AppLayout`, `AppSidebar`, `AppHeader`, `GlobalSearch` (`Ctrl+K`), `/login` with development preview buttons, role dashboards, Settings/Profile shells, and 12 isolated module folders.
- **Module 07 — Attendance Management:** 17 backend endpoints (`/api/v1/attendance/*`) + frontend with Daily Attendance, Attendance Register (with Student/Batch Summary drawers), Leave & Exceptions, Late Entries, Absence Alerts, and Attendance Rules.
- **Module 08 — Learning Management:** 37 backend endpoints (`/api/v1/lms/*`) + frontend with Study Materials, Homework & Submissions, Student Learning Feed, Doubts & Replies, and Syllabus Progress.
- **Module 09 — Examination Management:** 24 backend endpoints (`/api/v1/exams/*`) + frontend with Examinations, Exam Types, Subject Scheduling, Candidates, Question Bank/Papers, Marks Entry (`scored`/`absent`/`exempted`), Results Preview/Report Cards, and Grading Rules.
- **Module 10 — Performance Analysis (Backend):** 18 read-only backend endpoints (`/api/v1/performance/*`) covering Student Progress, Subject-wise Performance, Examination Comparisons, Attendance Trends (lecture vs daily kept separate), Score Analysis (weighted vs mean vs median), Performance History, Batch-wise Performance, and structured Progress Reports. Frontend implementation pending.
- **Module 12 — Reports & Analytics (Backend):** 36 backend endpoints (`/api/v1/reports/*`) covering Fee Collections (exact integer paise), Outstanding Fees & 7-bucket Aging, Attendance Reports (lecture vs daily separate), Examination Reports, Academic/Homework/Syllabus Reports, Student/Batch/Teacher Reports, Role Dashboards, Saved Reports CRUD, and genuine zero-dependency **PDF (`.pdf`)** & **Excel (`.xlsx`)** binary exports. Frontend implementation pending.

**Local Development & Migrations (Windows PowerShell):**
```powershell
# 1. Apply local D1 migrations (000–021) — required after pulling new migrations
npx wrangler d1 migrations apply DB --config wrangler.jsonc --persist-to .wrangler/state --local

# 2. Start backend API (http://127.0.0.1:8787)
npx wrangler dev backend/src/index.ts --config wrangler.jsonc --persist-to .wrangler/state --local --ip 127.0.0.1 --port 8787

# 3. Configure frontend/.env.local with VITE_API_BASE_URL=http://127.0.0.1:8787 and start frontend (http://127.0.0.1:5173)
npm run dev
```

**Pending:**
- Business logic & API endpoints for Modules 01–06 and 11 (D1 tables/views already exist in `000`–`018`).
- Frontend implementation for Module 10 (`performance/`) and Module 12 (`reports/`).
- Master-data lookup endpoints (batches, subjects, courses, rooms, teachers, students).
- Live Firebase Authentication (`AUTH_REQUIRED=true`), Razorpay payments, WhatsApp outbound delivery (currently disabled), production deployment, and optional AI service.

---

## 29. Definition of Done

### For Phase 0 (Current)
- All root and frontend directories exist with `.gitkeep` tracking empty folders.
- Root `.gitignore`, `.env.example`, and valid minimal `package.json` exist.
- `README.md`, `frontend/README.md`, and `frontend/UI_LOCK.md` are complete, accurate, and cross-linked.
- No functional code, dummy data, database schema, backend logic, or unnecessary dependencies exist.

### For Future Feature Modules (Phase 4+)
- Follows the agreed API contract and shared identifiers.
- Strictly complies with [`frontend/UI_LOCK.md`](./frontend/UI_LOCK.md) and [`frontend/README.md`](./frontend/README.md).
- Handles loading, empty, error, and validation states cleanly.
- Enforces backend RBAC independently of frontend visibility.
- Includes relevant automated tests passing with zero TypeScript/lint errors.
- Contains no hardcoded dummy records, credentials, or cross-module private imports.
- Reviewed and approved via Pull Request into `develop`.

---

## 30. Related Documentation & AI Assistant Rules

### Key Project Documents
- [Frontend Architecture & Developer Guide (`frontend/README.md`)](./frontend/README.md)
- [Locked UI Design System (`frontend/UI_LOCK.md`)](./frontend/UI_LOCK.md)
- [Environment Configuration Template (`.env.example`)](./.env.example)

### Mandatory Instructions for AI Coding Assistants

Before starting **any** development task, every AI coding assistant **must** read:
1. Root [`README.md`](./README.md)
2. [`frontend/README.md`](./frontend/README.md)
3. [`frontend/UI_LOCK.md`](./frontend/UI_LOCK.md)

Then follow these rules strictly:
- Understand the assigned module and its team ownership.
- Check existing shared components before building new UI.
- Check existing API contracts and shared identifiers.
- Follow the approved architecture and locked UI design system (`UI_LOCK.md`).
- Modify **only** files relevant to the assigned task.
- Do not redesign existing pages or change the locked design system.
- Do not introduce unnecessary dependencies.
- Do not create duplicate functionality or duplicate components.
- Do not introduce dummy production data or hardcoded records.
- Do not modify unrelated modules (especially the other team's modules).
- Do not change the proposed technology stack independently.
- Report any shared file changes and cross-module integration dependencies.
- Verify completed work before reporting success.
