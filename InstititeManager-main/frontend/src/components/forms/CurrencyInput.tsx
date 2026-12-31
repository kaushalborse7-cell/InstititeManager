import * as React from 'react';
import { IndianRupee } from 'lucide-react';
import { Input, type InputProps } from '@/components/ui/Input';
import { cn } from '@/utils/cn';

export const CurrencyInput = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(
  ({ className, ...props }, ref) => {
    return (
      <div className="relative">
        <IndianRupee
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
          aria-hidden="true"
        />
        <Input
          ref={ref}
          type="number"
          inputMode="decimal"
          min={0}
          step="1"
          className={cn('pl-9 tabular-nums', className)}
          {...props}
        />
      </div>
    );
  },
);
CurrencyInput.displayName = 'CurrencyInput';
