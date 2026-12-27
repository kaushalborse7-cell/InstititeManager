import * as React from 'react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/utils/cn';

export interface ChartCardProps {
  title: string;
  description?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  description,
  headerRight,
  children,
  footer,
  className,
}: ChartCardProps) {
  return (
    <Card className={cn('flex h-full flex-col p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold leading-5 text-text-primary">{title}</h3>
          {description && (
            <p className="mt-0.5 text-xs leading-4 text-text-muted">{description}</p>
          )}
        </div>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>
      <div className="mt-4 flex-1">{children}</div>
      {footer && <div className="mt-4 border-t border-divider pt-3">{footer}</div>}
    </Card>
  );
}
