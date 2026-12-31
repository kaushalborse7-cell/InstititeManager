import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  IndianRupee,
  UserCheck,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { ChartCard } from '@/components/charts/ChartCard';
import { AttendanceDonutChart, HorizontalBarChart } from '@/components/charts/DashboardCharts';
import { ActivityList, QuickActionCard } from '@/components/charts/DashboardWidgets';
import { CircularProgress, ProgressBar } from '@/components/charts/ProgressIndicators';
import { StatCard } from '@/components/charts/StatCard';
import { PageContainer } from '@/components/common/PageStructure';
import { BRANDING_CONFIG } from '@/config/branding';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAppStore } from '@/store/useAppStore';
import type {
  ActivityItemDatum,
  AttendanceMixDatum,
  BatchAttendanceDatum,
  FeeCollectionSummaryDatum,
} from '@/types/common';
import {
  formatCurrencyINR,
  formatDateInInstituteTZ,
  formatNumberIN,
  formatPercentage,
  getTimeGreeting,
} from '@/utils/formatters';

export interface AdminDashboardData {
  totalStudents?: number | null;
  teachingStaff?: number | null;
  activeBatches?: number | null;
  averageAttendance?: number | null;
  feesCollected?: number | null;
  pendingDues?: number | null;
  pendingDuesStudents?: number | null;
  batchAttendance?: BatchAttendanceDatum[];
  studentAttendanceMix?: AttendanceMixDatum | null;
  staffAttendanceMix?: AttendanceMixDatum | null;
  feeCollection?: FeeCollectionSummaryDatum | null;
  recentActivity?: ActivityItemDatum[];
}

export function AdminDashboardPage({ data }: { data?: AdminDashboardData }) {
  useDocumentTitle('Admin Dashboard');
  const selectedYear = useAppStore((s) => s.selectedAcademicYear);
  const [attendanceTab, setAttendanceTab] = React.useState<'students' | 'staff'>('students');
  const [attendancePeriod, setAttendancePeriod] = React.useState<'day' | 'week' | 'month'>('day');

  const now = new Date();
  const greeting = getTimeGreeting(now);
  const formattedDate = formatDateInInstituteTZ(now);
  const currentMonth = formatDateInInstituteTZ(now, { month: 'long', year: 'numeric' });

  const batchAttendance = data?.batchAttendance ?? [];
  const activeMix =
    attendanceTab === 'students'
      ? (data?.studentAttendanceMix ?? null)
      : (data?.staffAttendanceMix ?? null);
  const feeSummary = data?.feeCollection ?? null;
  const collectedPct =
    feeSummary && feeSummary.targetAmount > 0
      ? Math.round((feeSummary.collectedAmount / feeSummary.targetAmount) * 100)
      : null;

  return (
    <PageContainer className="space-y-5">
      {/* Row 1: Greeting */}
      <section aria-label="Greeting">
        <h1 className="text-[22px] font-semibold leading-[30px] tracking-[-0.01em] text-text-primary">
          {greeting}, {BRANDING_CONFIG.instituteName}
        </h1>
        <p className="mt-0.5 text-[13px] text-text-muted">{formattedDate}</p>
      </section>

      {/* Rows 2 & 3: 6 KPI Cards (3x2 on desktop) */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        <StatCard
          label="Total Students"
          value={formatNumberIN(data?.totalStudents)}
          context="Active students"
          icon={GraduationCap}
          tone="blue"
        />
        <StatCard
          label="Teaching Staff"
          value={formatNumberIN(data?.teachingStaff)}
          context="Availability pending"
          icon={UsersRound}
          tone="purple"
        />
        <StatCard
          label="Active Batches"
          value={formatNumberIN(data?.activeBatches)}
          context={`Academic Year ${selectedYear}`}
          icon={BookOpen}
          tone="green"
        />
        <StatCard
          label="Average Attendance"
          value={formatPercentage(data?.averageAttendance)}
          context="Across all batches"
          icon={ClipboardCheck}
          tone="cyan"
        />
        <StatCard
          label="Fees Collected"
          value={formatCurrencyINR(data?.feesCollected)}
          context={currentMonth}
          icon={IndianRupee}
          tone="purple"
        />
        <StatCard
          label="Pending Dues"
          value={formatCurrencyINR(data?.pendingDues)}
          context={
            data?.pendingDuesStudents !== undefined && data?.pendingDuesStudents !== null
              ? `${data.pendingDuesStudents} students`
              : 'Pending count unavailable'
          }
          icon={AlertTriangle}
          tone="orange"
        />
      </section>

      {/* Row 4 & 5: Asymmetric Analytics Grid matching Reference */}
      <section
        aria-label="Analytics and quick actions"
        className="grid grid-cols-1 gap-4 xl:grid-cols-12"
      >
        {/* Left + Center Analytics Columns */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:col-span-8">
          {/* Batch-wise Attendance */}
          <ChartCard
            title="Attendance by Batch"
            description="Batch-wise average attendance"
            headerRight={
              <Badge variant="info" className="tabular-nums">
                Avg {formatPercentage(data?.averageAttendance)}
              </Badge>
            }
          >
            <HorizontalBarChart data={batchAttendance} />
          </ChartCard>

          {/* Attendance Overview Donut */}
          <ChartCard
            title="Attendance"
            description={`Status mix, ${attendanceTab}`}
            headerRight={
              <Select
                value={attendancePeriod}
                onValueChange={(v) => setAttendancePeriod(v as 'day' | 'week' | 'month')}
              >
                <SelectTrigger aria-label="Attendance timeframe" className="h-8 w-[92px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="day">Day</SelectItem>
                  <SelectItem value="week">Week</SelectItem>
                  <SelectItem value="month">Month</SelectItem>
                </SelectContent>
              </Select>
            }
          >
            <Tabs
              value={attendanceTab}
              onValueChange={(v) => setAttendanceTab(v as 'students' | 'staff')}
              className="mb-4"
            >
              <TabsList variant="underline">
                <TabsTrigger value="students" variant="underline" className="text-[13px]">
                  Students
                </TabsTrigger>
                <TabsTrigger value="staff" variant="underline" className="text-[13px]">
                  Staff
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <AttendanceDonutChart
              data={activeMix}
              centerLabel="present"
              emptyDescription={`No ${attendanceTab} attendance logs for this ${attendancePeriod}.`}
            />
          </ChartCard>

          {/* Recent Activity (spans both analytics columns on desktop) */}
          <Card className="p-5 md:col-span-2">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text-primary">Recent Activity</h3>
              <Link
                to="/admin/reports"
                className="inline-flex items-center gap-0.5 text-xs font-medium text-text-secondary transition-colors hover:text-primary"
              >
                View all
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <ActivityList items={data?.recentActivity ?? []} />
          </Card>
        </div>

        {/* Right Column: Quick Actions + Fee Collection Summary */}
        <div className="flex flex-col gap-4 xl:col-span-4">
          <Card className="p-5">
            <h3 className="mb-3.5 text-sm font-semibold text-text-primary">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              <QuickActionCard
                label="Add Student"
                icon={UserPlus}
                to="/admin/students"
                tone="blue"
              />
              <QuickActionCard
                label="Mark Attendance"
                icon={UserCheck}
                to="/admin/attendance"
                tone="cyan"
              />
              <QuickActionCard
                label="Collect Fee"
                icon={IndianRupee}
                to="/admin/fees"
                tone="green"
              />
              <QuickActionCard
                label="Generate Report"
                icon={BarChart3}
                to="/admin/reports"
                tone="purple"
              />
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-text-primary">
                Fee Collection — {feeSummary?.periodLabel ?? currentMonth}
              </h3>
            </div>
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <CircularProgress value={collectedPct} label="collected" />
              <div className="w-full flex-1 space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-text-secondary">Collected</span>
                    <span className="font-semibold text-text-primary tabular-nums">
                      {formatCurrencyINR(feeSummary?.collectedAmount)}
                    </span>
                  </div>
                  <ProgressBar
                    value={feeSummary?.collectedAmount ?? 0}
                    max={feeSummary?.targetAmount || 100}
                    colorClassName="bg-primary"
                    heightClassName="h-2"
                    label="Collected fee progress"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-text-secondary">Pending</span>
                    <span className="font-semibold text-warning-foreground tabular-nums">
                      {formatCurrencyINR(feeSummary?.pendingAmount)}
                    </span>
                  </div>
                  <ProgressBar
                    value={feeSummary?.pendingAmount ?? 0}
                    max={feeSummary?.targetAmount || 100}
                    colorClassName="bg-warning"
                    heightClassName="h-2"
                    label="Pending fee progress"
                  />
                </div>

                <p className="text-[11px] text-text-muted tabular-nums">
                  Target: {formatCurrencyINR(feeSummary?.targetAmount)}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>
    </PageContainer>
  );
}
