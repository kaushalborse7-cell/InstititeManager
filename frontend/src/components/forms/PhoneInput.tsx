import * as React from 'react';
import { Input, type InputProps } from '@/components/ui/Input';
import { cn } from '@/utils/cn';

export interface PhoneInputProps extends Omit<InputProps, 'type'> {
  countryCode?: string;
}

export const PhoneInput = React.forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ className, countryCode = '+91', ...props }, ref) => {
    return (
      <div className="relative flex items-center">
        <span className="pointer-events-none inline-flex h-10 items-center rounded-l-control border border-r-0 border-border bg-surface-subtle px-3 text-sm font-medium text-text-secondary">
          {countryCode}
        </span>
        <Input
          ref={ref}
          type="tel"
          inputMode="numeric"
          className={cn('rounded-l-none', className)}
          {...props}
        />
      </div>
    );
  },
);
PhoneInput.displayName = 'PhoneInput';
