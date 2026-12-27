import * as React from 'react';
import { Link2 } from 'lucide-react';
import { Input, type InputProps } from '@/components/ui/Input';
import { cn } from '@/utils/cn';

export const URLInput = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(
  ({ className, placeholder = 'https://', ...props }, ref) => (
    <div className="relative">
      <Link2
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />
      <Input
        ref={ref}
        type="url"
        placeholder={placeholder}
        className={cn('pl-9', className)}
        {...props}
      />
    </div>
  ),
);
URLInput.displayName = 'URLInput';
