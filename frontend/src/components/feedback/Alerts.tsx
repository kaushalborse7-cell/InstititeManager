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
    container:
      'border-[rgba(20,107,85,0.2)] bg-[rgba(241,249,245,0.92)] text-[#17231f] backdrop-blur-sm',
    icon: Info,
  },
  success: {
    container:
      'border-[rgba(21,116,86,0.22)] bg-[rgba(232,245,239,0.92)] text-[#0d5141] backdrop-blur-sm',
    icon: CheckCircle2,
  },
  warning: {
    container:
      'border-[rgba(183,106,18,0.24)] bg-[rgba(255,247,235,0.92)] text-[#854d0e] backdrop-blur-sm',
    icon: AlertCircle,
  },
  danger: {
    container:
      'border-[rgba(220,38,38,0.22)] bg-[rgba(255,238,238,0.94)] text-[#991b1b] backdrop-blur-sm',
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
        'flex items-start gap-2.5 rounded-[14px] border px-4 py-3 text-[13px] leading-5 shadow-card',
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
