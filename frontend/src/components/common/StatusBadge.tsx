import { Badge } from '@/components/ui/Badge';
import type { StatusTone } from '@/types/common';
import { cn } from '@/utils/cn';

const DOT_COLORS: Record<StatusTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  purple: 'bg-purple',
  neutral: 'bg-text-muted',
};

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  withDot?: boolean;
  className?: string;
}

export function StatusBadge({
  label,
  tone = 'neutral',
  withDot = true,
  className,
}: StatusBadgeProps) {
  return (
    <Badge variant={tone} className={className}>
      {withDot && (
        <span className={cn('h-1.5 w-1.5 rounded-full', DOT_COLORS[tone])} aria-hidden="true" />
      )}
      <span>{label}</span>
    </Badge>
  );
}
