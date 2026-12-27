import * as React from 'react';
import { Inbox, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'px-4 py-6' : 'px-6 py-12',
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-control bg-surface-subtle text-text-muted',
          compact ? 'mb-2.5 h-9 w-9' : 'mb-3.5 h-11 w-11',
        )}
      >
        <Icon className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
      </div>
      <h4 className={cn('font-semibold text-text-primary', compact ? 'text-[13px]' : 'text-sm')}>
        {title}
      </h4>
      {description && (
        <p
          className={cn(
            'mt-1 max-w-sm text-text-muted',
            compact ? 'text-xs' : 'text-[13px] leading-5',
          )}
        >
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
