
# Institute Management System

A private, full-featured Institute Management ERP designed to manage academic, administrative, financial and communication activities for a specific educational institute.

## 1. Project Overview

The system provides three role-based portals:

- Admin
- Teacher
- Student

Parents receive selected notifications through WhatsApp without requiring a separate login account.

The project uses a single-institute database architecture with optional branch management.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js + TypeScript |
| UI | Tailwind CSS |
| Backend | TypeScript / Cloudflare Workers (planned) |
| Database | Cloudflare D1 (SQLite) |
| Database CLI | Wrangler |
| Authentication | Firebase |
| File Storage | Cloudinary / Cloudflare R2 |
| Notifications | WhatsApp Cloud API |
| Payments | Razorpay |
| Version Control | Git and GitHub |

PostgreSQL, Prisma, Redis and Docker are not required for the current database implementation.

## 3. Project Modules

| No. | Module |
|---|---|
| 01 | Admission Management |
| 02 | Student Management |
| 03 | Fee Management |
| 04 | Staff and Teacher Management |
| 05 | Batch and Class Management |
| 06 | Timetable and Scheduling |
| 07 | Attendance Management |
| 08 | Learning Management |
| 09 | Examination Management |
| 10 | Performance Analysis |
| 11 | Communication Management |
| 12 | Reports and Analytics |

## 4. Project Folder Structure

```text
institute-management-system/
│
├── frontend/
├── backend/
├── ai-service/
│
├── database/
│   ├── README.md
│   └── d1/
│       ├── migrations/
│       ├── seeds/
│       ├── queries/
│       ├── TABLE_CATALOG.md
│       ├── erd.mmd
│       ├── fixture-counts.json
│       ├── validation.json
│       └── seed-guard.sql
│
├── docs/
├── scripts/
│   └── setup-d1.ps1
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── wrangler.jsonc
└── README.md
```

## 5. System Requirements

Before starting development, install:

- Node.js
- npm
- Git
- Visual Studio Code
- Windows PowerShell

Recommended VS Code extensions:

- SQLite Viewer
- ESLint
- Prettier
- Tailwind CSS IntelliSense
- GitLens

Wrangler is included in the project dependencies and does not need to be installed globally.

## 6. Clone the Project

Open your terminal and run:

```powershell
git clone <github-repository-url>
```

Navigate into the downloaded project folder:

```powershell
cd institute-management-system
```

Open the project in VS Code:

```powershell
code .
```

## 7. Install Dependencies

Run the following command in the project root:

```powershell
npm ci
```

This installs the dependencies according to the existing package-lock.json file.

Do not delete the lockfile or run npm audit fix --force without discussing dependency changes with the team.

## 8. Initialize the Local Database

Every developer will work with their own local D1 database during development.

Execute the following command from the project root:

```powershell
.\scripts\setup-d1.ps1 -SeedDemo
```

This command automatically:

1. Applies database migrations.
2. Creates database tables.
3. Creates indexes and relationships.
4. Creates reporting views.
5. Inserts interconnected dummy data.
6. Verifies the student count.

Expected output:

```text
students
200
```

IMPORTANT:

- Run the dummy-data setup only once per local database.
- Do not run the remote setup command for normal development.
- The local database is independent of the online Cloudflare database.
- Cloudflare account access is not required for local database development.

## 9. PowerShell Execution Policy Error

If PowerShell reports that setup-d1.ps1 is not digitally signed, first review the script and check your execution policy:

```powershell
Get-ExecutionPolicy -List
```

If your policy is RemoteSigned, unblock the trusted setup script:

```powershell
Unblock-File -Path .\scripts\setup-d1.ps1
```

Then run:

```powershell
.\scripts\setup-d1.ps1 -SeedDemo
```

Do not disable PowerShell security permanently or override organization-managed security policies. Contact the project maintainer if the error persists.

## 10. Database Information

The database includes the following:

| Component | Quantity |
|---|---:|
| Application tables | 88 |
| Migration files | 23 (`000`–`022`) |
| Reporting views | 13 |
| Dummy records | Approximately 25,594 |

### Dummy Dataset

| Record Type | Quantity |
|---|---:|
| Users | 215 |
| Students | 200 |
| Teachers | 12 |
| Batches | 8 |
| Lectures | 480 |
| Attendance records | 12,000 |
| Fee installments | 800 |
| Examination marks | 800 |
| Homework submissions | 1,578 |

All dummy records are fictional and intended for development and testing.

Dummy accounts are not working Firebase login accounts. Live payment and WhatsApp integrations must remain disabled in the development environment.

## 11. Local Database Storage

The actual local database is stored inside:

```text
.wrangler/state/v3/d1/
```

This folder is generated automatically by Wrangler.

To locate SQLite database files:

```powershell
Get-ChildItem .\.wrangler -Recurse -File |
Where-Object { $_.Name -like "*.sqlite*" }
```

Install the SQLite Viewer extension in VS Code to inspect database tables visually.

Do not directly edit the SQLite database files managed by Wrangler.

## 12. Execute Database Queries

Verify the total number of students:

```powershell
npx wrangler d1 execute education-erp-dev --local --command="SELECT COUNT(*) FROM students;"
```

View student records:

```powershell
npx wrangler d1 execute education-erp-dev --local --command="SELECT * FROM students LIMIT 10;"
```

View teacher records:

```powershell
npx wrangler d1 execute education-erp-dev --local --command="SELECT * FROM teachers;"
```

View fee summaries:

```powershell
npx wrangler d1 execute education-erp-dev --local --command="SELECT * FROM v_fee_summary LIMIT 10;"
```

View academic performance:

```powershell
npx wrangler d1 execute education-erp-dev --local --command="SELECT * FROM v_student_performance LIMIT 10;"
```

List all database tables:

```powershell
npx wrangler d1 execute education-erp-dev --local --command="SELECT name FROM sqlite_schema WHERE type='table';"
```

## 13. Database Folder Responsibilities

### migrations/

Contains numbered SQL files responsible for:

- Creating tables.
- Adding columns.
- Defining foreign keys.
- Creating indexes.
- Updating database structure.

### seeds/

Contains:

- Default configuration data.
- User roles and permissions.
- Dummy student and teacher records.
- Academic data.
- Sample fees, attendance and examination data.

### queries/

Contains SQL queries for:

- Retrieving records.
- Testing relationships.
- Checking reports.
- Verifying database operations.

### database/README.md

Contains detailed database architecture, module responsibilities, table descriptions, workflows and database development guidelines.

### TABLE_CATALOG.md

Contains the columns, data types and relationships of individual database tables.

### erd.mmd

Contains the database entity relationship diagram in Mermaid format.

## 14. Run the Frontend

To start the React application, execute:

```powershell
npm run dev
```

Open the local URL displayed in the terminal, normally:

```text
http://localhost:5173
```

The database is ready, but complete backend API integration is still under development. Database records will appear on application screens once the corresponding APIs and frontend integrations are implemented.

## 15. Local Database vs Online Database

| Feature | Local D1 | Online D1 |
|---|---|---|
| Storage | Developer's computer | Cloudflare servers |
| Dummy data | Available after setup | Available |
| Internet required for database queries | No | Yes |
| Shared among developers | No | Yes |
| Independent testing | Yes | Limited |
| Cloudflare permissions required | No | Yes |

All developers should use the local database by default.

The online database is reserved for shared integration testing and approved deployment activities.

## 16. Shared Cloudflare Database

Development database name:

```text
education-erp-dev
```

The shared database is managed by the project owner.

Only authorized maintainers should execute remote migrations.

To apply approved migrations remotely:

```powershell
npx wrangler d1 migrations apply education-erp-dev --remote
```

Do not execute the remote demo-data setup repeatedly.

Developer access to the shared database will be provided only when required.

## 17. Database Modification Rules

When a new feature requires a database change:

1. Create a new numbered SQL migration file.
2. Do not modify previously applied migrations.
3. Test the migration against the local database.
4. Verify existing records are preserved.
5. Update database documentation.
6. Commit the migration to GitHub.
7. Request review before merging.
8. The authorized maintainer applies approved migrations remotely.

Example:

```text
database/d1/migrations/
├── 018_demo_seed_history.sql
├── 019_add_student_fields.sql
└── 020_add_new_feature.sql
```

Never delete or reset the shared database without project-owner approval.

## 18. Backend Development Rules

- Access D1 through the backend, not directly from React.
- Use parameterized SQL queries.
- Validate every request.
- Verify Firebase identity before granting access.
- Enforce user roles and permissions on the backend.
- Restrict teachers to their assigned batches.
- Restrict students to their own records.
- Store financial amounts as integer paise.
- Maintain audit records for sensitive changes.
- Preserve historical attendance, fee and examination records.
- Store uploaded files externally and save their references in D1.
- Use atomic database operations for related financial or academic writes.

## 19. GitHub Collaboration

Create a separate branch for every assigned module or feature.

Example:

```powershell
git checkout -b feature/attendance-management
```

After completing the work:

```powershell
git add .
git commit -m "feat: implement attendance management"
git push origin feature/attendance-management
```

Create a pull request for review.

Do not directly push incomplete features or unreviewed database migrations to the main branch.

## 20. Files That Must Not Be Uploaded

Ensure the following files and folders are excluded using .gitignore:

```gitignore
node_modules/
.wrangler/
dist/
coverage/
.env
.env.*
!.env.example
.dev.vars
.dev.vars.*
*.log
*.sqlite
*.sqlite-wal
*.sqlite-shm
*.db
*.dump
education-erp-before-update.sql
```

Never commit:

- Cloudflare API tokens
- Firebase administrator credentials
- Razorpay secret keys
- WhatsApp access tokens
- Real student personal information
- Private database backups

## 21. Development Status

| Component | Status |
|---|---|
| Frontend foundation | Available |
| Database schema | Completed |
| Database dummy data | Completed |
| Local database setup | Available |
| Cloudflare shared development database | Available |
| Backend APIs | Modules 07–10 & 12 implemented (Attendance 17, LMS 37, Examinations 24, Performance 18, Reports 36 + PDF/XLSX) |
| Firebase Authentication | Pending |
| Frontend API integration | Pending |
| Razorpay integration | Pending |
| WhatsApp integration | Pending |
| Production deployment | Pending |

## 22. Team Responsibilities

Each developer is responsible for:

- Developing their assigned modules.
- Following the existing project structure.
- Using the shared database schema.
- Maintaining existing API and database contracts.
- Testing changes locally.
- Updating documentation.
- Submitting reviewed pull requests.

The project owner is responsible for shared database migrations, production access, deployment and third-party service credentials.

## 23. Additional Documentation

Read the following files before starting module development:

- `database/README.md`
- `database/d1/TABLE_CATALOG.md`
- `database/d1/erd.mmd`
- `docs/TEAM_WORKFLOW.md`
- `docs/MODULE_INTEGRATION.md`
- `docs/FRONTEND_DEVELOPMENT.md`
- `frontend/README.md`

The Cloudflare D1 database guide is the current source of truth for database development. Earlier references to PostgreSQL, Prisma and Redis in legacy documentation are superseded.

---

Developed collaboratively for a private educational institute.

All source code, database structures and documentation are intended for authorized project developers only.
