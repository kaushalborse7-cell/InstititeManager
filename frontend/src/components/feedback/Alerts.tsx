import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, WifiOff, XCircle } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { cn } from '@/utils/cn';

export interface InlineAlertProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const ALERT_STYLES = {
  info: {
    container: 'border-info/20 bg-info-soft text-info-foreground',
    icon: Info,
  },
  success: {
    container: 'border-success/20 bg-success-soft text-success-foreground',
    icon: CheckCircle2,
  },
  warning: {
    container: 'border-warning/25 bg-warning-soft text-warning-foreground',
    icon: AlertCircle,
  },
  danger: {
    container: 'border-danger/25 bg-danger-soft text-danger-foreground',
    icon: XCircle,
  },
} as const;

export function InlineAlert({
  variant = 'info',
  title,
  children,
  className,
}: InlineAlertProps) {
  const { container, icon: Icon } = ALERT_STYLES[variant];
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-2.5 rounded-control border px-3.5 py-2.5 text-[13px] leading-5',
        container,
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5 opacity-95' : undefined}>{children}</div>
      </div>
    </div>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="alert"
      className="flex items-center justify-center gap-2 border-b border-warning/25 bg-warning-soft px-4 py-2 text-xs font-medium text-warning-foreground"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>You appear to be offline. Some actions may be unavailable.</span>
    </div>
  );
}
