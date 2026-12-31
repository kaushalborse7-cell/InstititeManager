import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/AlertDialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/Sheet';
import { cn } from '@/utils/cn';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
}: ModalProps) {
  const maxWidth = size === 'sm' ? 'max-w-sm' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(maxWidth, 'bg-white/95 backdrop-blur-md')}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div>{children}</div>
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

export interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: FormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('max-w-xl bg-white/95 backdrop-blur-md', className)}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        className={cn(
          'rounded-[14px] backdrop-blur-md',
          destructive
            ? 'border-[rgba(220,38,38,0.22)] bg-[rgba(255,238,238,0.95)]'
            : 'border-border bg-white/95',
        )}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className={destructive ? 'text-[#991B1B]' : undefined}>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className={destructive ? 'text-[#7F1D1D]' : undefined}>
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? 'destructive' : 'primary'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface DeleteConfirmationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemLabel: string;
  onConfirm: () => void;
}

export function DeleteConfirmation({
  open,
  onOpenChange,
  itemLabel,
  onConfirm,
}: DeleteConfirmationProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${itemLabel}?`}
      description={`Are you sure you want to delete this ${itemLabel.toLowerCase()}? Historical records such as payments, published results, and attendance should be archived instead of permanently deleted.`}
      confirmLabel="Delete"
      destructive
      onConfirm={onConfirm}
    />
  );
}

export type SideDrawerSize = 'sm' | 'md' | 'lg' | 'summary' | 'batch-summary';

const DRAWER_WIDTHS: Record<SideDrawerSize, string> = {
  sm: 'sm:max-w-[420px]',
  md: 'sm:max-w-[480px]',
  lg: 'sm:max-w-[600px]',
  summary: 'sm:max-w-[820px]',
  'batch-summary': 'sm:max-w-[760px]',
};

export interface SideDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  side?: 'left' | 'right';
  size?: SideDrawerSize;
  className?: string;
}

export function SideDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  side = 'right',
  size = 'md',
  className,
}: SideDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className={cn('p-0', DRAWER_WIDTHS[size], className)}>
        <div className="shrink-0 border-b border-divider bg-white/75 px-6 py-4 pr-14">
          <SheetTitle className="text-[17px] font-semibold leading-6 text-text-primary">
            {title}
          </SheetTitle>
          {description && (
            <SheetDescription className="mt-1 text-[13px] leading-5 text-text-secondary">
              {description}
            </SheetDescription>
          )}
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 ims-scroll">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-divider bg-white/90 px-6 py-4 backdrop-blur-sm">
            {footer}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
