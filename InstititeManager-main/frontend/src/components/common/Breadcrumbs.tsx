import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({
  items,
  className,
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  if (items.length === 0) return null;
  return (
    <nav aria-label="Breadcrumb" className={cn('flex items-center gap-1.5 text-xs', className)}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
            {idx > 0 && (
              <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
            )}
            {item.href && !isLast ? (
              <Link
                to={item.href}
                className="text-text-muted transition-colors hover:text-text-primary"
              >
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? 'font-medium text-text-secondary' : 'text-text-muted'}>
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
