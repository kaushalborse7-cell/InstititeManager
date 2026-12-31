import { Link } from 'react-router-dom';
import { CalendarDays, Clock, History, type LucideIcon } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { ActivityItemDatum, ScheduleItemDatum, StatusTone } from '@/types/common';
import { cn } from '@/utils/cn';
import { formatRelativeTime } from '@/utils/formatters';

export type QuickActionTone = 'blue' | 'cyan' | 'green' | 'purple' | 'orange';

const ACTION_TONE_CLASSES: Record<QuickActionTone, string> = {
  blue: 'bg-info-soft text-info-foreground hover:bg-[#DCE9FF]',
  cyan: 'bg-cyan-soft text-cyan-foreground hover:bg-[#D2F0F5]',
  green: 'bg-success-soft text-success-foreground hover:bg-[#D3F2E5]',
  purple: 'bg-purple-soft text-purple-foreground hover:bg-[#E7DCFF]',
  orange: 'bg-warning-soft text-warning-foreground hover:bg-[#FFEACC]',
};

export function QuickActionCard({
  label,
  icon: Icon,
  to,
  tone = 'blue',
  onClick,
  className,
}: {
  label: string;
  icon: LucideIcon;
  to?: string;
  tone?: QuickActionTone;
  onClick?: () => void;
  className?: string;
}) {
  const sharedClasses = cn(
    'flex min-h-[86px] flex-col items-center justify-center gap-2 rounded-[10px] px-3 py-3.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
    ACTION_TONE_CLASSES[tone],
    className,
  );

  const content = (
    <>
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <span className="text-xs font-medium leading-4">{label}</span>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={sharedClasses}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={sharedClasses}>
      {content}
    </button>
  );
}

const ACTIVITY_ICON_BG: Record<StatusTone, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  purple: 'bg-purple-soft text-purple',
  neutral: 'bg-surface-subtle text-text-secondary',
};

export function ActivityList({
  items,
  emptyTitle = 'No recent activity yet',
  emptyDescription = 'Updates across admissions, attendance, fees, and exams will appear here once backend integration is live.',
}: {
  items: ActivityItemDatum[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        compact
        icon={History}
        title={emptyTitle}
        description={emptyDescription}
        className="py-7"
      />
    );
  }

  return (
    <ul className="divide-y divide-divider">
      {items.map((item) => (
        <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-control',
                ACTIVITY_ICON_BG[item.tone ?? 'info'],
              )}
            >
              <History className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-text-primary">{item.title}</p>
              <p className="mt-0.5 text-xs text-text-muted">
                {item.actor} · {item.module}
              </p>
            </div>
          </div>
          <span className="shrink-0 whitespace-nowrap text-xs text-text-muted">
            {formatRelativeTime(item.timestamp)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ScheduleCard({
  items,
  emptyTitle = 'No scheduled sessions today',
  emptyDescription = 'Scheduled lectures and exams will appear here once timetable data is available.',
}: {
  items: ScheduleItemDatum[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        compact
        icon={CalendarDays}
        title={emptyTitle}
        description={emptyDescription}
        className="py-7"
      />
    );
  }

  return (
    <ul className="divide-y divide-divider">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-text-primary">{item.subject}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {item.startTime} – {item.endTime}
              </span>
              {item.batchName && <span>· {item.batchName}</span>}
              {item.roomNumber && <span>· Room {item.roomNumber}</span>}
            </p>
          </div>
          {item.status && <StatusBadge label="Scheduled" tone={item.status} />}
        </li>
      ))}
    </ul>
  );
}
