import { toast } from '@/components/feedback/Toast';

export function notifySuccess(title: string, description?: string): void {
  toast.success(title, { id: `students-ok-${title}`, description, duration: 4000 });
}

export function notifyError(title: string, description?: string): void {
  toast.error(title, { id: `students-err-${title}-${description ?? ''}`, description, duration: 7000 });
}
