import * as React from 'react';
import { cn } from '@/utils/cn';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError, ...props }, ref) => {
    return (
      <textarea
        aria-invalid={hasError || undefined}
        className={cn(
          'flex min-h-[88px] w-full rounded-control border border-border bg-white/90 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted transition-all duration-150 hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:border-primary disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60',
          hasError && 'border-danger focus-visible:border-danger focus-visible:ring-danger/25',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = 'Textarea';

export { Textarea };
