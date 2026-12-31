import { type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/utils/cn';

export type PastelTone = 'blue' | 'purple' | 'green' | 'cyan' | 'orange' | 'red' | 'neutral';

const TONE_CLASSES: Record<PastelTone, string> = {
  blue: 'bg-info-soft text-info',
  purple: 'bg-purple-soft text-purple',
  green: 'bg-success-soft text-success',
  cyan: 'bg-cyan-soft text-cyan',
  orange: 'bg-warning-soft text-warning',
  red: 'bg-danger-soft text-danger',
  neutral: 'bg-surface-subtle text-text-secondary',
};

export interface StatCardProps {
  label: string;
  value: string | number;
  context?: string;
  icon: LucideIcon;
  tone?: PastelTone;
  className?: string;
}

export function StatCard({
  label,
  value,
  context,
  icon: Icon,
  tone = 'blue',
  className,
}: StatCardProps) {
  return (
    <Card className={cn('p-5 transition-colors hover:border-[#DCE2E7]', className)}>
      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-control',
            TONE_CLASSES[tone],
          )}
        >
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </div>
        {context && (
          <span className="text-right text-xs leading-4 text-text-muted">{context}</span>
        )}
      </div>
      <div className="mt-4">
        <p className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-text-primary tabular-nums">
          {value}
        </p>
        <p className="mt-1 text-[13px] leading-[18px] text-text-secondary">{label}</p>
      </div>
    </Card>
  );
}
