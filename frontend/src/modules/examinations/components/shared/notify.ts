import { toast } from '@/components/feedback/Toast';

export function notifySuccess(title: string, description?: string, id?: string): void {
  toast.success(title, { id: id ?? `exam-ok-${title}`, description, duration: 4000 });
}

export function notifyError(title: string, description?: string, id?: string): void {
  toast.error(title, { id: id ?? `exam-err-${title}-${description ?? ''}`, description, duration: 7000 });
}
