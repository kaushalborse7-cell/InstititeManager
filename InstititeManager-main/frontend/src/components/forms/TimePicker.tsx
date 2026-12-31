import * as React from 'react';
import { Input, type InputProps } from '@/components/ui/Input';
import { cn } from '@/utils/cn';

export const TimePicker = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(
  ({ className, ...props }, ref) => (
    <Input ref={ref} type="time" className={cn('tabular-nums', className)} {...props} />
  ),
);
TimePicker.displayName = 'TimePicker';
