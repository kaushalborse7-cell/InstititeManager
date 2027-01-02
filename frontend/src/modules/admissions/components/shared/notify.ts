import { toast } from '@/components/feedback/Toast';
import type { ApiErrorResponse } from '@/types/common';

export function notifySuccess(title: string, description?: string, id?: string): void {
  toast.success(title, { id: id ?? `adm-ok-${title}`, description, duration: 4000 });
}

export function notifyError(title: string, error?: unknown, id?: string): void {
  const description =
    error && typeof error === 'object' && 'message' in error
      ? String((error as ApiErrorResponse).message)
      : typeof error === 'string'
        ? error
        : 'Please try again.';
  toast.error(title, { id: id ?? `adm-err-${title}-${description}`, description, duration: 7000 });
}
