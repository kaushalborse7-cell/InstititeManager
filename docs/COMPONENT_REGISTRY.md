# Shared Component Registry

Check this registry before creating any new component. All components live under `frontend/src/components/` or `frontend/src/layouts/`.

## Import Examples

```tsx
import { Button } from '@/components/ui/Button';
import { FormField, PhoneInput, CurrencyInput } from '@/components/forms';
import { DataTable, SearchInput, TableToolbar } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { StatCard } from '@/components/charts/StatCard';
import { ChartCard } from '@/components/charts/ChartCard';
import { ConfirmDialog, Modal, SideDrawer } from '@/components/modals/Overlays';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { toast } from '@/components/feedback/Toast';
```

## Implemented Categories

- **Basic UI (`@/components/ui/`):** `Button`, `IconButton`, `Input`, `Textarea`, `Label`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `Badge`, `Avatar`, `Tooltip`, `Separator`, `Card`, `Tabs`, `Popover`, `Dialog`, `AlertDialog`, `DropdownMenu`, `Sheet`, `Command`.
- **Forms (`@/components/forms`):** `FormField`, `PasswordInput`, `PhoneInput`, `CurrencyInput`, `NumberInput`, `DatePicker`, `TimePicker`, `URLInput`, `SearchableSelect`, `MultiSelect`, `FileUpload`, `FormSection`, `FormActions`.
- **Data (`@/components/tables/DataTable` & `@/components/common/StatusBadge`):** `DataTable`, `TableToolbar`, `FilterBar`, `SearchInput`, `Pagination`, `SortableHeader`, `ColumnVisibility`, `RowActions`, `StatusBadge`, `EmptyState`.
- **Dashboard & Charts (`@/components/charts/`):** `StatCard`, `ChartCard`, `ProgressBar`, `CircularProgress`, `HorizontalBarChart`, `AttendanceDonutChart`, `LineChartCard`, `QuickActionCard`, `ActivityList`, `ScheduleCard`.
- **Overlays (`@/components/modals/Overlays`):** `Modal`, `FormDialog`, `ConfirmDialog`, `DeleteConfirmation`, `SideDrawer`.
- **Feedback (`@/components/feedback/`):** `LoadingSpinner`, `PageLoader`, `Skeleton`, `SkeletonCard`, `TableSkeleton`, `EmptyState`, `ErrorState`, `InlineAlert`, `OfflineBanner`, `AppToaster`, `toast`.
- **Layout & Shell (`@/layouts/` & `@/components/common/`):** `AppLayout`, `RoleLayout`, `AppSidebar`, `MobileSidebar`, `AppHeader`, `GlobalSearch`, `AcademicYearSelector`, `NotificationMenu`, `UserMenu`, `RouteErrorBoundary`, `PageContainer`, `PageHeader`, `SectionHeader`, `Breadcrumbs`, `ModulePageShell`.
- **Access (`@/components/common/AccessGuards`):** `ProtectedRoute`, `RoleGuard`, `PermissionGuard`, `DevelopmentPreviewGuard`.
