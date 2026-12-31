import * as React from 'react';
import { Button, type ButtonProps } from './Button';
import { cn } from '@/utils/cn';

export interface IconButtonProps extends Omit<ButtonProps, 'size'> {
  'aria-label': string;
  size?: 'sm' | 'default';
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, variant = 'ghost', size = 'default', ...props }, ref) => {
    return (
      <Button
        ref={ref}
        variant={variant}
        size="icon"
        className={cn(size === 'sm' ? 'h-8 w-8' : 'h-9 w-9', 'shrink-0', className)}
        {...props}
      />
    );
  },
);
IconButton.displayName = 'IconButton';
