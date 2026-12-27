import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, GraduationCap, IndianRupee, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Checkbox } from '@/components/ui/Checkbox';
import { Switch } from '@/components/ui/Switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/RadioGroup';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import {
  CurrencyInput,
  DatePicker,
  FileUpload,
  FormField,
  PasswordInput,
  PhoneInput,
  TimePicker,
  URLInput,
} from '@/components/forms';
import { DataTable, SearchInput, TableToolbar } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageContainer, PageHeader } from '@/components/common/PageStructure';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { InlineAlert } from '@/components/feedback/Alerts';
import { SkeletonCard, TableSkeleton } from '@/components/feedback/Loading';
import { toast } from '@/components/feedback/Toast';
import { ConfirmDialog, Modal, SideDrawer } from '@/components/modals/Overlays';
import { StatCard } from '@/components/charts/StatCard';
import { ChartCard } from '@/components/charts/ChartCard';
import { AttendanceDonutChart, HorizontalBarChart } from '@/components/charts/DashboardCharts';
import { CircularProgress, ProgressBar } from '@/components/charts/ProgressIndicators';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const COLOR_SWATCHES = [
  { name: 'Primary Green', hex: '#176B57' },
  { name: 'Primary Hover', hex: '#115744' },
  { name: 'Primary Soft', hex: '#EAF3EF' },
  { name: 'Application BG', hex: '#F7F9FB' },
  { name: 'Primary Text', hex: '#161B22' },
  { name: 'Secondary Text', hex: '#59636E' },
  { name: 'Muted Text', hex: '#68737D' },
  { name: 'Border', hex: '#E8ECEF' },
  { name: 'Success', hex: '#16A673' },
  { name: 'Warning', hex: '#D97706' },
  { name: 'Danger', hex: '#DC3545' },
  { name: 'Information', hex: '#2563EB' },
  { name: 'Purple', hex: '#7C3AED' },
];

export function UiKitPage() {
  useDocumentTitle('UI Kit (Dev Only)');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <PageContainer className="space-y-8">
        <PageHeader
          title="Developer UI Kit"
          description="Development-only showcase of shared components and locked design tokens from UI_LOCK.md."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link to="/login">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Login
              </Link>
            </Button>
          }
        />

        <InlineAlert variant="warning" title="Development Route Only">
          This route (`/dev/ui-kit`) is excluded from normal institute navigation and production
          builds. All examples are neutral component demonstrations.
        </InlineAlert>

        {/* Colour Palette */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-text-primary">Locked Colour Tokens</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {COLOR_SWATCHES.map((swatch) => (
              <Card key={swatch.name} className="overflow-hidden">
                <div
                  className="h-14 w-full border-b border-divider"
                  style={{ backgroundColor: swatch.hex }}
                />
                <div className="p-3">
                  <p className="text-xs font-semibold text-text-primary">{swatch.name}</p>
                  <p className="text-[11px] font-mono text-text-muted">{swatch.hex}</p>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* Typography */}
        <Card className="space-y-3 p-6">
          <h2 className="text-base font-semibold text-text-primary">Typography Scale (Inter)</h2>
          <p className="text-[22px] font-semibold leading-[30px]">Page Heading — 22px / 600</p>
          <p className="text-base font-semibold">Section Heading — 16px / 600</p>
          <p className="text-sm font-semibold">Card Heading — 14px / 600</p>
          <p className="text-sm font-normal">Body Text — 14px / 400</p>
          <p className="text-[13px] font-normal text-text-secondary">Table Text — 13px / 400</p>
          <p className="text-xs text-text-muted">Helper / Small Text — 12px / 400</p>
          <p className="text-[26px] font-semibold tabular-nums">KPI Value — 26px / 600</p>
        </Card>

        {/* Buttons & Status Badges */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold text-text-primary">Buttons & Variants</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button isLoading loadingText="Saving...">
                Loading
              </Button>
              <Button disabled>Disabled</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm">Small (32px)</Button>
              <Button size="default">Default (40px)</Button>
              <Button size="lg">Large (44px)</Button>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold text-text-primary">Status Badges</h2>
            <div className="flex flex-wrap gap-2">
              <StatusBadge label="Active" tone="success" />
              <StatusBadge label="Pending" tone="warning" />
              <StatusBadge label="Overdue" tone="danger" />
              <StatusBadge label="Scheduled" tone="info" />
              <StatusBadge label="Archived" tone="neutral" />
              <StatusBadge label="Accent" tone="purple" />
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button variant="outline" size="sm" onClick={() => setModalOpen(true)}>
                Open Modal
              </Button>
              <Button variant="outline" size="sm" onClick={() => setDrawerOpen(true)}>
                Open Side Drawer
              </Button>
              <Button variant="outline" size="sm" onClick={() => setConfirmOpen(true)}>
                Confirm Dialog
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => toast.success('Component notification triggered.')}
              >
                Trigger Toast
              </Button>
            </div>
          </Card>
        </div>

        {/* Form Controls */}
        <Card className="space-y-5 p-6">
          <h2 className="text-base font-semibold text-text-primary">Form Controls</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <FormField id="kit-text" label="Text Input" required helperText="Standard single-line input">
              <Input id="kit-text" placeholder="Enter value" />
            </FormField>
            <FormField id="kit-password" label="Password Input">
              <PasswordInput id="kit-password" placeholder="Enter password" />
            </FormField>
            <FormField id="kit-phone" label="Phone Input">
              <PhoneInput id="kit-phone" placeholder="98XXXXXXXX" />
            </FormField>
            <FormField id="kit-currency" label="Currency Input (INR)">
              <CurrencyInput id="kit-currency" placeholder="0" />
            </FormField>
            <FormField id="kit-date" label="Date Picker">
              <DatePicker id="kit-date" />
            </FormField>
            <FormField id="kit-time" label="Time Picker">
              <TimePicker id="kit-time" />
            </FormField>
            <FormField id="kit-url" label="URL Input">
              <URLInput id="kit-url" />
            </FormField>
            <FormField id="kit-error" label="Validation Error State" error="This field is required.">
              <Input id="kit-error" hasError placeholder="Invalid entry" />
            </FormField>
            <FormField id="kit-textarea" label="Textarea">
              <Textarea id="kit-textarea" placeholder="Add notes..." className="min-h-[40px]" />
            </FormField>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 text-sm">
                <Checkbox defaultChecked /> Checkbox
              </label>
              <label className="inline-flex items-center gap-2 text-sm">
                <Switch defaultChecked /> Switch
              </label>
              <RadioGroup defaultValue="a" className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm">
                  <RadioGroupItem value="a" /> Option A
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <RadioGroupItem value="b" /> Option B
                </label>
              </RadioGroup>
            </div>
            <FileUpload id="kit-file" accept=".pdf,.png,.jpg" />
          </div>
        </Card>

        {/* StatCards & Charts (Empty States) */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-text-primary">KPI Cards & Chart Containers</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Sample Label" value="—" context="Context text" icon={GraduationCap} tone="blue" />
            <StatCard label="Active Items" value="—" context="Current period" icon={BookOpen} tone="green" />
            <StatCard label="Attendance" value="—" context="Empty state" icon={UserCheck} tone="cyan" />
            <StatCard label="Currency" value="—" context="INR formatted" icon={IndianRupee} tone="purple" />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <ChartCard title="Horizontal Bar Chart" description="Empty container state">
              <HorizontalBarChart data={[]} />
            </ChartCard>
            <ChartCard title="Attendance Donut" description="Empty container state">
              <AttendanceDonutChart data={null} />
            </ChartCard>
            <ChartCard title="Progress Indicators" description="Reusable ring & bars">
              <div className="flex items-center gap-5">
                <CircularProgress value={null} label="progress" />
                <div className="flex-1 space-y-3">
                  <ProgressBar value={65} colorClassName="bg-primary" label="Primary progress" />
                  <ProgressBar value={40} colorClassName="bg-warning" label="Warning progress" />
                </div>
              </div>
            </ChartCard>
          </div>
        </section>

        {/* Table, Tabs & States */}
        <Tabs defaultValue="table">
          <TabsList variant="underline">
            <TabsTrigger value="table" variant="underline">Table Empty State</TabsTrigger>
            <TabsTrigger value="loading" variant="underline">Loading Skeletons</TabsTrigger>
            <TabsTrigger value="feedback" variant="underline">Feedback States</TabsTrigger>
          </TabsList>
          <TabsContent value="table">
            <DataTable
              columns={[
                { key: 'id', header: 'ID' },
                { key: 'name', header: 'Label' },
                { key: 'category', header: 'Category' },
                { key: 'status', header: 'Status' },
              ]}
              data={[]}
              toolbar={
                <TableToolbar
                  search={
                    <SearchInput
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onClear={() => setSearch('')}
                      placeholder="Filter example..."
                    />
                  }
                />
              }
              pagination={{
                page: 1,
                totalPages: 1,
                totalItems: 0,
                pageSize: 10,
                onPageChange: () => undefined,
              }}
            />
          </TabsContent>
          <TabsContent value="loading" className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
            <TableSkeleton rows={4} columns={4} />
          </TabsContent>
          <TabsContent value="feedback" className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <EmptyState title="Empty State Component" description="Displayed when no records exist." />
            </Card>
            <ErrorState onRetry={() => toast.info('Retry clicked')} />
          </TabsContent>
        </Tabs>

        {/* Overlays */}
        <Modal
          open={modalOpen}
          onOpenChange={setModalOpen}
          title="Example Modal"
          description="Use small modals for confirmations and medium modals for short forms."
          footer={
            <>
              <Button variant="outline" onClick={() => setModalOpen(false)}>Close</Button>
              <Button onClick={() => setModalOpen(false)}>Okay</Button>
            </>
          }
        >
          <p className="text-[13px] text-text-secondary">
            Modal content inherits locked border radius, padding, and focus management.
          </p>
        </Modal>

        <SideDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          title="Record Preview Drawer"
          description="Use drawers for quick previews without leaving the table context."
          footer={
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>Close</Button>
            </div>
          }
        >
          <EmptyState compact title="Drawer body slot" description="Render record details here." />
        </SideDrawer>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm action?"
          description="Use ConfirmDialog for every destructive or irreversible user action."
          destructive
          confirmLabel="Confirm"
          onConfirm={() => toast.info('Confirmed action.')}
        />
      </PageContainer>
    </div>
  );
}
