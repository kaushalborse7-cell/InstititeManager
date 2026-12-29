import * as React from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, hasError, ...props }, ref) => {
    return (
      <input
        type={type}
        aria-invalid={hasError || undefined}
        className={cn(
          'flex h-10 w-full rounded-control border border-border bg-white/90 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted transition-all duration-150 file:border-0 file:bg-transparent file:text-sm file:font-medium hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:border-primary disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60',
          hasError && 'border-danger focus-visible:border-danger focus-visible:ring-danger/25',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };
