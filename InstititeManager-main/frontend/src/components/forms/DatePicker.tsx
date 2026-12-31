import * as React from 'react';
import { Input, type InputProps } from '@/components/ui/Input';
import { cn } from '@/utils/cn';

export const DatePicker = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(
  ({ className, ...props }, ref) => (
    <Input ref={ref} type="date" className={cn('tabular-nums', className)} {...props} />
  ),
);
DatePicker.displayName = 'DatePicker';
