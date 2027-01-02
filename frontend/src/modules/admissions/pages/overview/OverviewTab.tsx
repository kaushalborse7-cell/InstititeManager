import {
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Layers,
  MessageSquare,
  UserCheck,
  Users,
} from 'lucide-react';
import { ProgressBar } from '@/components/charts/ProgressIndicators';
import { StatCard } from '@/components/charts/StatCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SkeletonCard } from '@/components/feedback/Loading';
import { useAdmissionsOverview } from '../../hooks/useAdmissions';
import styles from '../AdmissionsPage.module.css';

interface OverviewTabProps {
  apiConfigured: boolean;
  onNavigateTab: (tab: string) => void;
}

export function OverviewTab({ apiConfigured, onNavigateTab }: OverviewTabProps) {
  const { data, isLoading, isError, error, refetch } = useAdmissionsOverview(apiConfigured);

  if (!apiConfigured) {
    return (
      <div className={styles.section}>
        <EmptyState
          title="Backend API not configured"
          description="Set VITE_API_BASE_URL in frontend/.env.local to load live admissions metrics."
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={styles.section}>
        <div className={styles.kpiGrid}>
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={styles.section}>
        <ErrorState
          title="Unable to load admissions overview"
          description={
            error && typeof error === 'object' && 'message' in error
              ? String((error as { message: string }).message)
              : 'Please verify the backend server is running.'
          }
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const overview = data?.data;
  if (!overview) {
    return (
      <div className={styles.section}>
        <EmptyState title="No overview data available" description="Admissions summary returned empty." />
      </div>
    );
  }

  const seatPct =
    overview.batches.totalCapacity > 0
      ? (overview.batches.activeEnrollments / overview.batches.totalCapacity) * 100
      : 0;

  return (
    <div className={styles.section}>
      <div className={styles.kpiGrid}>
        <button
          type="button"
          className="text-left"
          onClick={() => onNavigateTab('enquiries')}
        >
          <StatCard
            label="Total Enquiries"
            value={overview.enquiries.total}
            context={`${overview.enquiries.new} new · ${overview.enquiries.demo} demo`}
            icon={MessageSquare}
            tone="green"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => onNavigateTab('followups')}
        >
          <StatCard
            label="Pending Follow-ups"
            value={overview.followups.pending}
            context={`${overview.followups.overdue} overdue`}
            icon={Clock}
            tone={overview.followups.overdue > 0 ? 'orange' : 'green'}
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => onNavigateTab('demos')}
        >
          <StatCard
            label="Demo Bookings"
            value={overview.demos.scheduled}
            context={`${overview.demos.attended} attended · ${overview.demos.missed} missed`}
            icon={CalendarCheck}
            tone="cyan"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => onNavigateTab('registrations')}
        >
          <StatCard
            label="Registered Students"
            value={overview.registrations.totalStudents}
            context={`${overview.registrations.pendingUserLogins} pending login`}
            icon={Users}
            tone="blue"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => onNavigateTab('forms')}
        >
          <StatCard
            label="Pending Admissions"
            value={overview.admissions.pending}
            context={`${overview.admissions.total} total forms`}
            icon={ClipboardList}
            tone="orange"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => onNavigateTab('forms')}
        >
          <StatCard
            label="Confirmed Admissions"
            value={overview.admissions.approved}
            context={`${overview.admissions.rejected} rejected`}
            icon={CheckCircle2}
            tone="green"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => onNavigateTab('allocations')}
        >
          <StatCard
            label="Active Batches"
            value={overview.batches.activeBatches}
            context={`${overview.batches.activeEnrollments}/${overview.batches.totalCapacity} seated`}
            icon={Layers}
            tone="purple"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => onNavigateTab('allocations')}
        >
          <StatCard
            label="Available Seats"
            value={overview.batches.availableSeats}
            context={`${Math.round(seatPct)}% occupied`}
            icon={UserCheck}
            tone="green"
          />
        </button>
      </div>

      <div className={styles.twoCol}>
        <div className={`${styles.glassCard} ${styles.cardPad}`}>
          <h3 className={styles.subHeading}>Enquiry Conversion Breakdown</h3>
          <div className="space-y-3 text-[13px]">
            {(
              [
                ['New', overview.enquiries.new, 'bg-slate-400'],
                ['Contacted', overview.enquiries.contacted, 'bg-warning'],
                ['Demo Scheduled', overview.enquiries.demo, 'bg-cyan'],
                ['Converted', overview.enquiries.converted, 'bg-success'],
                ['Closed', overview.enquiries.closed, 'bg-danger'],
              ] as const
            ).map(([label, count, color]) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-text-secondary">{label}</span>
                  <span className="font-medium text-text-primary tabular-nums">{count}</span>
                </div>
                <ProgressBar
                  value={count}
                  max={Math.max(1, overview.enquiries.total)}
                  colorClassName={color}
                  heightClassName="h-1.5"
                  label={`${label} enquiries`}
                />
              </div>
            ))}
          </div>
        </div>

        <div className={`${styles.glassCard} ${styles.cardPad}`}>
          <h3 className={styles.subHeading}>Seat Capacity & Login Activation</h3>
          <div className="space-y-4 text-[13px]">
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-text-secondary">Batch Seat Utilization</span>
                <span className="font-medium text-text-primary tabular-nums">
                  {overview.batches.activeEnrollments} / {overview.batches.totalCapacity}
                </span>
              </div>
              <ProgressBar
                value={overview.batches.activeEnrollments}
                max={Math.max(1, overview.batches.totalCapacity)}
                label="Batch seat utilization"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-text-secondary">Activated Student Logins</span>
                <span className="font-medium text-text-primary tabular-nums">
                  {overview.registrations.activeUserLogins} / {overview.registrations.totalStudents}
                </span>
              </div>
              <ProgressBar
                value={overview.registrations.activeUserLogins}
                max={Math.max(1, overview.registrations.totalStudents)}
                colorClassName="bg-info"
                label="Activated student logins"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-lg border border-divider bg-surface-subtle/50 p-3">
                <p className="text-[11px] uppercase tracking-wider text-text-muted">Completed Follow-ups</p>
                <p className="mt-1 text-lg font-semibold text-text-primary tabular-nums">
                  {overview.followups.completed}
                </p>
              </div>
              <div className="rounded-lg border border-divider bg-surface-subtle/50 p-3">
                <p className="text-[11px] uppercase tracking-wider text-text-muted">Attended Demos</p>
                <p className="mt-1 text-lg font-semibold text-text-primary tabular-nums">
                  {overview.demos.attended}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
