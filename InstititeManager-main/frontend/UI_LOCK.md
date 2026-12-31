# UI Design System Specification (`UI_LOCK.md`)

> **UI VERSION:** `2.0`  
> **STATUS:** `LOCKED (APPROVED REVISION)`  
> **REFERENCE:** Approved v2.0 Enterprise Green ERP Enhancement (subtle gradients, glass surfaces, accordion navigation, slide-in drawers)  
> **APPLIES TO:** All 12 modules, all 3 roles (`ADMIN`, `TEACHER`, `STUDENT`), and all shared components.  
> **ENFORCEMENT:** Mandatory for every developer and every AI coding assistant.

---

## 10.1 Design Principles

The Institute Management System must deliver a consistent, trustworthy, daily-use educational ERP experience.

### Required Characteristics
- Clean and professional
- Minimal and practical
- Modern educational ERP
- Light theme only (no unapproved dark mode or mixed themes)
- Compact and readable
- Consistent spacing
- Subtle borders (`1px`)
- Minimal shadows
- Balanced information density
- Easy navigation
- Suitable for daily administrative use
- Consistent across all 12 modules
- **Dynamic institute branding** (do not copy any reference application's name, logo, dummy data, or branding)

### Strictly Avoid
- Heavy glass blur or unreadable transparency
- Bright neon colours or multiple unrelated icon colours
- Large decorative illustrations or floating decorative shapes
- Oversized headings or oversized buttons
- Excessive/distracting/continuous animations
- Unnecessary nested cards
- Excessive shadows
- Random colour combinations
- Generic AI-generated dashboard styling
- Cartoon illustrations

Maintain usability and contrast as the highest priority.

### Approved v2.0 Visual Enhancements
- Subtle static light mint-to-white application background gradient
- Translucent glass-inspired surfaces (`rgba(255,255,255,0.82)` + light backdrop blur + solid fallback)
- Monochrome green-tinted outline Lucide icons across navigation and controls
- Collapsible single-open accordion sidebar categories with smooth transitions and vertical guide lines
- Soft rounded buttons (`10px`), subtle primary green gradient, and `1px` hover lift
- Right-side slide-in drawers for standard forms, summaries, and advanced filters
- Glassmorphism notification popups (top-right on desktop, soft red for errors, soft green for success)

---

## 10.2 Locked Colour System

> These values are design specifications derived from the visual reference brief, not measured pixel samples. Use darker accessible foreground variants wherever required to meet WCAG contrast on light/pastel surfaces.

| Token Name | Hex / Value | Intended Usage |
| --- | --- | --- |
| **Primary Green** | `#146B55` | Primary buttons, active indicators, navigation & control icons |
| **Primary Dark** | `#0D5141` | Deep brand text, high-contrast foreground accents |
| **Primary Hover** | `#105B49` | Hover/active state for primary actions |
| **Primary Light** | `#E8F5EF` | Active sidebar item background, subtle brand highlights |
| **Primary Soft** | `#F1F9F5` | Table row hover, subtle interactive tint |
| **Primary Gradient** | `linear-gradient(135deg, #19765E 0%, #105A48 100%)` | Primary action buttons |
| **Application BG** | `#F5F8F7` (gradient overlay) | Main scrollable workspace background |
| **Secondary BG** | `#F8FAFB` | Gradient midpoint and neutral surfaces |
| **Sidebar BG** | `rgba(255,255,255,0.84)` | Translucent left sidebar surface with light blur |
| **Header BG** | `rgba(255,255,255,0.82)` | Translucent top navigation header surface |
| **Card BG** | `#FFFFFF` | Content cards, modals, drawers |
| **Glass Surface** | `rgba(255,255,255,0.82)` | Glass-inspired containers and tables |
| **Glass Border** | `rgba(255,255,255,0.85)` | Subtle translucent inner edge |
| **Primary Text** | `#17231F` | Headings, primary body text, KPI numbers, strong labels |
| **Secondary Text** | `#52615B` | Descriptions, secondary labels, table secondary values |
| **Muted Text** | `#65756E` | Helper text, timestamps, placeholders |
| **Border** | `#DFE8E3` | Card borders, input borders, layout dividers |
| **Divider** | `#E7EEEA` | Subtle internal row/section separators |
| **Success** | `#157456` | Positive statuses (active, paid, present, completed) |
| **Warning** | `#B76A12` | Caution statuses (pending, partial, late) |
| **Danger** | `#C93636` | Error/destructive statuses (overdue, absent, failed) |
| **Danger Background** | `#FFF1F1` | Soft red alert/badge container |
| **Glass Error BG** | `rgba(255,238,238,0.94)` | Red glassmorphism error popup surface |
| **Glass Error Text** | `#991B1B` | High-contrast error popup foreground |

### Colour Governance Rules
- All colours must be managed through **central CSS variables and design tokens** (implemented in `frontend/src/styles/` during Phase 1).
- **No module-specific colour themes.**
- **No hardcoded hex colours** inside individual module components.

---

## 10.3 Typography

- **Primary Font:** `Inter`
- **Fallback Stack:** `system-ui, sans-serif`
- Do **not** introduce additional fonts without team approval.

| Text Role | Size / Weight | Notes |
| --- | --- | --- |
| **Page Title** | `22px` / `600` | Main heading in page header / top area |
| **Section Title** | `16px` / `600` | Major section headings within a page |
| **Card Title** | `14px` / `600` | Card and widget headers |
| **Body Text** | `14px` / `400` | Standard readable prose and content |
| **Table Text** | `13px` / `400` | Table cell content and row values |
| **Sidebar Text** | `14px` / `500` | Navigation menu items |
| **Form Labels** | `13px` / `500` | Input labels above form fields |
| **Helper Text** | `12px` / `400` | Field hints, timestamps, captions |
| **KPI Numbers** | `26px` / `600` | Primary metric figures in `StatCard` |
| **Button Text** | `14px` / `500` | Primary/secondary button labels |
| **Sidebar Group Label** | `11px` / `500` | Uppercase section headers in sidebar |

Maintain readable, balanced line heights across all text sizes.

---

## 10.4 Application Layout

### Desktop Shell Structure
- Fixed left white sidebar (`#FFFFFF`)
- White top navigation header (`#FFFFFF`)
- Light grey main content background (`#F7F9FB`)
- Scrollable main content region
- Consistent page padding
- White content cards (`#FFFFFF`) with `1px solid #E8ECEF` border

### Locked Geometry Tokens

| Property | Value |
| --- | --- |
| **Sidebar Width (Expanded)** | `244px` |
| **Sidebar Width (Collapsed)** | `72px` |
| **Header Height** | `64px` |
| **Page Padding** | `24px` |
| **Card Padding** | `20px` |
| **Card Gap** | `16px` |
| **Section Gap** | `24px` |
| **Card Border Radius** | `14px` |
| **Table Border Radius** | `15px` |
| **Button Border Radius** | `10px` |
| **Input Border Radius** | `10px` |
| **Border Width** | `1px` |

### Spacing Scale
Use only values from the locked spacing scale:

`4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `40px`

---

## 10.5 Sidebar Navigation

Navigation must be filtered according to the logged-in user's permissions (`ADMIN`, `TEACHER`, `STUDENT`). Use **Lucide React** outline icons consistently.

### Sidebar Header (Top)
- Dynamic institute logo (clean outline icon in Primary Green)
- Dynamic institute name (bold) with optional subtle version/edition subtitle beneath (never copy the reference app's name or logo)

### Navigation Groups & Items

**OVERVIEW**
- Dashboard

**PEOPLE**
- Admissions
- Students
- Staff & Teachers

**FINANCE**
- Fee Management

**ACADEMICS**
- Batches & Classes
- Timetable
- Learning Materials
- Examinations
- Performance

**ATTENDANCE**
- Attendance

**COMMUNICATION**
- Communication

**ANALYTICS**
- Reports

**SYSTEM**
- Settings

### Sidebar Footer (Bottom)
- Subtle top divider
- Circular neutral logged-in user avatar
- User name (bold) with email or role subtitle
- Right-aligned outline logout icon action

### Menu Item States
- **Active menu item:** Soft green background (`#EAF3EF`), dark green text (`#176B57` / accessible `#115744`), matching outline icon.
- **Inactive menu item:** Neutral text (`#59636E`), outline icon, subtle neutral hover background.

---

## 10.6 Top Header

Height: `64px` · Background: `#FFFFFF` · Bottom border: `1px solid #E8ECEF`

- **Left side:**
  - Current page title (bold)
  - Muted `/` separator + breadcrumb / subtitle (e.g., `Overview / Welcome back`)
- **Right side:**
  - Pill-shaped global search field (`Search...`) with right-aligned keyboard shortcut hint (`Ctrl K`)
  - Notification bell icon button
  - Subtle vertical divider
  - Dynamic institute name (bold) and logged-in role subtitle (right-aligned)
  - Circular profile / institute avatar

Rules:
- Do not create oversized headers.
- Do not add unrelated controls or clutter.
- Do **not** include a dark-mode/theme toggle in the header while the design system is locked to light theme only (the reference screenshot includes one, which is intentionally excluded until dark mode is formally approved).

---

## 10.7 Dashboard Design (Planned Layout Only)

> **Future Phase Reference:** Do not create dashboard pages or dummy statistics in Phase 0. All values must come from live backend APIs when implemented. Never copy the reference screenshot's branding, names, or sample numbers.

Large desktop screens use a balanced **three-column arrangement** on Rows 2–4 and an **asymmetric two-column arrangement** on Row 5, with subtle pastel icon backgrounds (`#E8F8F1`, `#EAF2FF`, `#F2ECFF`, `#FFF5E5`, `#FDECEC`).

| Row | Planned Widgets / Sections | Visual Pattern from Reference |
| --- | --- | --- |
| **Row 1** | Greeting + Current date | Unboxed bold greeting heading with muted full date directly below. |
| **Row 2** | **Total Students** · **Teaching Staff** · **Active Batches** | 3 equal KPI cards: rounded square pastel icon badge (top-left), muted context caption (top-right), bold KPI figure (middle), secondary label (bottom). |
| **Row 3** | **Average Attendance** · **Fees Collected** · **Pending Dues** | 3 equal KPI cards matching Row 2 geometry and spacing. |
| **Row 4** | Batch-wise attendance · Attendance distribution donut chart · Quick actions | Left card: horizontal rounded progress bars with right-aligned %, pill average badge in header, and threshold legend dots (Green `>=95%`, Blue `90–94%`, Amber `<90%`). Center card: compact timeframe dropdown (`Day`), underline tabs (active green underline), thick donut ring with centered % + label, vertical dot legend with right-aligned counts. Right card: **2×2 grid of soft pastel quick-action tiles** (stacked outline icon above centered short label). |
| **Row 5** | Recent activity · Fee collection summary | Left (wide): header with `View all >` link, compact list rows (pastel square icon, bold action text, muted actor/module metadata, right-aligned relative timestamp). Right (narrow): compact circular progress ring (`% collected`) beside stacked horizontal progress bars (`Collected` / `Pending`) with currency values and muted target note. |

### Quick Actions (2×2 Pastel Tile Grid)
- Add Student (light blue tile)
- Mark Attendance (light cyan/blue tile)
- Collect Fee (light green tile)
- Generate Report (light purple tile)

### Reference Reconciliation Notes
- **Navigation Adaptation:** The reference screenshot shows school-oriented items (`Parents`, `Grades`, `Certificates`, `ID Cards`) with `Admissions` near the bottom. Our system keeps the **locked coaching-institute sidebar groups in Section 10.5**, with **no separate parent login/portal item**.
- **Header Controls:** The reference shows a theme icon next to the bell; omitted here because light theme only is locked.
- **Branding & Data:** All names, logos, metrics, activity rows, and currencies from the reference are strictly illustrative and must never be copied into source code.

---

## 10.8 Standard Module Page Pattern

Every management module page must follow this exact vertical structure:

1. **Page title and short description** (left)
2. **Primary action button** (top right, e.g., `+ Add Student`)
3. **Summary cards** (only when genuinely useful — avoid unnecessary KPI cards)
4. **Search and filters** bar
5. **Data table**
6. **Pagination**

### Structural Example — Student Management
- **Header:** `Student Management` + concise description | Top right: `+ Add Student`
- **Filters:** `Search` | `Batch` | `Status` | `Academic Year`
- **Table Columns:** `Student ID` | `Name` | `Batch` | `Contact` | `Status` | `Actions`
- **Row Actions:** `View` | `Edit` | `Archive or Delete`

Apply the same structural pattern across Admissions, Students, Fees, Staff & Teachers, Batches, Timetable, Attendance, Learning, Examinations, Performance, Communication, and Reports.

---

## 10.9 Button System

### Shared Variants
- `Primary` (`#176B57` background, white text, hover `#115744`)
- `Secondary` (neutral surface, dark text)
- `Outline` (transparent/white with `1px` border `#E8ECEF`)
- `Ghost` (subtle hover, no border)
- `Destructive` (`#DC3545` accent for unsafe/delete actions)
- `Icon button` (compact icon-only control with `aria-label`)

### Locked Heights & Radius
- **Small:** `32px`
- **Default:** `40px`
- **Large:** `44px`
- **Border Radius:** `8px`

### Required Interactive States
Every button variant must support:
- Default state
- Hover state
- Focus state (visible keyboard ring)
- Disabled state
- Loading state (spinner + disabled)

The primary action on each page must be visually unmistakable.

---

## 10.10 Form System

### Standard Shared Controls
- Text input
- Email input
- Phone input
- Number input
- Currency input
- Date picker
- Time picker
- Select
- Multi-select
- Textarea
- Checkbox
- Radio button
- File upload
- URL input

### Layout & Behavior Rules
- **Desktop:** Two-column form layout where appropriate.
- **Mobile:** Single-column layout.
- **Complex Forms:** Break long workflows (e.g., admission forms) into clearly separated sections or steps.
- **Required Fields:** Clearly indicated next to the label.
- **Validation Errors:** Displayed directly below the relevant field.
- **Actions:** Consistent `Save` and `Cancel` placement and labeling.
- **Radius:** `8px` border radius with `1px solid #E8ECEF`.

---

## 10.11 Table System

All tables across all 12 modules must follow one central design (`DataTable`):

- White card background (`#FFFFFF`)
- Subtle header background
- Consistent column spacing and alignment
- Clear row separation (`#EEF1F4`)
- Subtle row hover highlight
- Search input and filter controls
- Sorting where useful
- Pagination
- Loading skeleton (`LoadingSkeleton`)
- Empty state (`EmptyState`)
- Error state (`ErrorState`)
- Standardized action menu (`ActionMenu`)

### Status Badge Colour Mapping

| Colour Family | Badge BG / Accent | Statuses |
| --- | --- | --- |
| **Green** | `#E8F8F1` / accessible `#16A673` | Active, Paid, Present, Completed |
| **Orange** | `#FFF5E5` / accessible `#D97706` | Pending, Partial, Late |
| **Red** | `#FDECEC` / accessible `#DC3545` | Overdue, Absent, Failed |
| **Blue** | `#EAF2FF` / accessible `#2563EB` | Scheduled, Informational |
| **Grey** | Neutral light grey / `#59636E` | Inactive, Archived |

**Accessibility Requirement:** Status must always remain understandable **without relying on colour alone** (always display clear text labels).

---

## 10.12 Modals and Drawers

| Container | When to Use |
| --- | --- |
| **Small Modal** | Confirmation dialogs and simple single-step actions |
| **Medium Modal** | Short create and edit forms |
| **Side Drawer** | Record previews and quick inline editing |
| **Full Page** | Complex multi-section forms and detailed workflows |

### Safety & Data Protection Rules
- All destructive actions require explicit confirmation (`ConfirmDialog`).
- Provide archive, delete, or cancellation actions wherever appropriate.
- **Protect financial records, published examination results, and historical attendance** from unsafe permanent deletion (use archival/cancellation/reversal workflows instead).

---

## 10.13 Responsive Design

| Breakpoint | Range | Layout Behavior |
| --- | --- | --- |
| **Desktop** | `1280px` and above | Full expanded sidebar (`240px`) and multi-column layouts |
| **Laptop** | `1024px–1279px` | Compact or collapsed sidebar (`72px`) |
| **Tablet** | `768px–1023px` | Collapsible navigation and two-column cards |
| **Mobile** | Below `768px` | Drawer navigation, single-column forms, and responsive tables |

### Non-Negotiable Rules
- Prevent **page-level horizontal overflow** at every viewport width.
- Tables scroll horizontally inside their card container on narrow screens.
- Ensure touch controls are comfortably sized and accessible on mobile devices.

---

## 10.14 Shared Component Registry

> **Planned Registry (Phase 1+):** Do **not** implement these components in Phase 0.  
> Every developer and AI assistant must check this registry before creating any new UI component.

| # | Component Name | Planned Location | Responsibility |
| --- | --- | --- | --- |
| 1 | `AppSidebar` | `src/layouts/` | Fixed left navigation sidebar with dynamic branding & role filtering |
| 2 | `AppHeader` | `src/layouts/` | Fixed top bar with page title, breadcrumbs, search, notifications, profile |
| 3 | `PageHeader` | `src/components/common/` | Module page heading, description, and primary action slot |
| 4 | `Breadcrumbs` | `src/components/common/` | Hierarchical navigation trail |
| 5 | `StatCard` | `src/components/common/` | KPI card with subtle pastel icon container and metric value |
| 6 | `DataTable` | `src/components/tables/` | Standardized searchable, sortable, paginated data table |
| 7 | `SearchInput` | `src/components/tables/` | Debounced search input styled to locked radius/height |
| 8 | `FilterBar` | `src/components/tables/` | Horizontal/responsive filter control container |
| 9 | `StatusBadge` | `src/components/common/` | Semantic badge with text label (never colour-only) |
| 10 | `FormField` | `src/components/forms/` | Label, required mark, input slot, helper text, and error display |
| 11 | `DatePicker` | `src/components/forms/` | Accessible date selection control |
| 12 | `TimePicker` | `src/components/forms/` | Accessible time selection control |
| 13 | `SelectField` | `src/components/forms/` | Single/multi-select field integrated with React Hook Form |
| 14 | `FileUpload` | `src/components/forms/` | Controlled upload input with file type/size feedback |
| 15 | `ActionMenu` | `src/components/common/` | Compact row-level actions menu (`View`, `Edit`, `Archive`/`Delete`) |
| 16 | `ConfirmDialog` | `src/components/modals/` | Small modal for confirming destructive or irreversible actions |
| 17 | `FormDialog` | `src/components/modals/` | Medium modal wrapping short create/edit forms |
| 18 | `DetailsDrawer` | `src/components/modals/` | Slide-over side drawer for record preview and quick editing |
| 19 | `Pagination` | `src/components/tables/` | Standardized table pagination control |
| 20 | `EmptyState` | `src/components/feedback/` | Clean empty-data display with optional primary/reset action |
| 21 | `ErrorState` | `src/components/feedback/` | Recoverable error view with retry button |
| 22 | `LoadingSkeleton` | `src/components/feedback/` | Layout-matched skeleton loading placeholders |
| 23 | `NotificationToast` | `src/components/feedback/` | Transient success/warning/error feedback notification |
| 24 | `ChartCard` | `src/components/charts/` | Card wrapper for Recharts visualizations with header & empty state |
| 25 | `PermissionGuard` | `src/components/common/` | Conditional UI renderer based on user role/permissions (paired with backend RBAC) |

---

## 10.15 UI Change Control

```text
UI VERSION: 2.0
STATUS: LOCKED (APPROVED REVISION)
SCOPE: Green monochrome icon system, subtle gradient background, glass-inspired
       surfaces, glass notification popups, collapsible accordion sidebar groups,
       rounded button styling (10px) with subtle hover lift, right-side drawer
       forms & summary drawers, expandable/drawer advanced filters, and table
       readability standards (46–52px row height, sticky headers, tabular numbers).
```

No developer or AI coding assistant may independently change:
- Colour palette
- Typography
- Sidebar structure
- Header structure
- Global spacing
- Border radius
- Shared components
- Global layout
- Icon library (`Lucide React`)
- Responsive design rules

### Change Approval Process
1. Document the proposed global UI change with clear rationale and visual impact across both teams.
2. Review the proposal with Team A and Team B.
3. Obtain explicit project team approval before modifying shared tokens or `UI_LOCK.md`.
4. Increment `UI VERSION` (e.g., `1.0` -> `1.1`) whenever an approved design change is introduced.
5. **Module development must adapt to the shared design system — never the other way around.**
