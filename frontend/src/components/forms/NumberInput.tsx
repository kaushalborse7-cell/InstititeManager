import * as React from 'react';
import { Input, type InputProps } from '@/components/ui/Input';
import { cn } from '@/utils/cn';

export const NumberInput = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(
  ({ className, ...props }, ref) => (
    <Input ref={ref} type="number" className={cn('tabular-nums', className)} {...props} />
  ),
);
NumberInput.displayName = 'NumberInput';
