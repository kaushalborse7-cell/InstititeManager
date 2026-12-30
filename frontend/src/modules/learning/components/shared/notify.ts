import { toast } from '@/components/feedback/Toast';

export function notifySuccess(title: string, description?: string, id?: string): void {
  toast.success(title, { id: id ?? `lms-ok-${title}`, description, duration: 4000 });
}

export function notifyError(title: string, description?: string, id?: string): void {
  toast.error(title, { id: id ?? `lms-err-${title}-${description ?? ''}`, description, duration: 7000 });
}
