import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'text-primary-foreground shadow-btn-primary [background-image:var(--color-primary-gradient)] hover:-translate-y-px hover:shadow-btn-primary-hover active:shadow-btn-primary',
        default:
          'text-primary-foreground shadow-btn-primary [background-image:var(--color-primary-gradient)] hover:-translate-y-px hover:shadow-btn-primary-hover active:shadow-btn-primary',
        secondary:
          'border border-border bg-white/90 text-primary shadow-sm hover:-translate-y-px hover:border-primary/30 hover:bg-primary-soft active:shadow-none',
        outline:
          'border border-border bg-white/85 text-text-primary hover:-translate-y-px hover:border-primary/35 hover:bg-primary-soft/60 hover:text-primary',
        ghost: 'text-text-secondary hover:bg-primary-soft/70 hover:text-primary',
        destructive:
          'bg-danger text-white shadow-sm hover:-translate-y-px hover:bg-[#B02A2A] hover:shadow-md active:shadow-sm',
        link: 'text-primary underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        sm: 'h-8 px-3 text-[13px]',
        default: 'h-10 px-4 text-sm',
        lg: 'h-11 px-5 text-sm',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
  loadingText?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      isLoading = false,
      loadingText,
      disabled,
      children,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        {...props}
      >
        {asChild ? (
          children
        ) : (
          <>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isLoading && loadingText ? loadingText : children}
          </>
        )}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
