import { cn } from '@/utils/cn';

export interface ProgressBarProps {
  value: number;
  max?: number;
  colorClassName?: string;
  trackClassName?: string;
  heightClassName?: string;
  label?: string;
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  colorClassName = 'bg-success',
  trackClassName = 'bg-surface-subtle',
  heightClassName = 'h-2',
  label,
  className,
}: ProgressBarProps) {
  const safePct = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(safePct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn(
        'w-full overflow-hidden rounded-full',
        heightClassName,
        trackClassName,
        className,
      )}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-300', colorClassName)}
        style={{ width: `${safePct}%` }}
      />
    </div>
  );
}

export interface CircularProgressProps {
  value: number | null;
  size?: number;
  strokeWidth?: number;
  label?: string;
  color?: string;
  className?: string;
}

export function CircularProgress({
  value,
  size = 86,
  strokeWidth = 9,
  label = 'collected',
  color = 'var(--color-primary)',
  className,
}: CircularProgressProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const hasValue = value !== null && !Number.isNaN(value);
  const clamped = hasValue ? Math.min(100, Math.max(0, value)) : 0;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-divider)"
          strokeWidth={strokeWidth}
        />
        {hasValue && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-300"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[15px] font-semibold leading-tight text-text-primary tabular-nums">
          {hasValue ? `${Math.round(clamped)}%` : '—'}
        </span>
        {label && <span className="mt-0.5 text-[10px] leading-3 text-text-muted">{label}</span>}
      </div>
    </div>
  );
}
