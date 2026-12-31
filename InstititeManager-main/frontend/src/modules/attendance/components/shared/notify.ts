import { toast } from '@/components/feedback/Toast';

export function notifySuccess(title: string, description?: string, id?: string): void {
  toast.success(title, {
    id: id ?? `success-${title}`,
    description,
    duration: 4000,
  });
}

export function notifyError(title: string, description?: string, id?: string): void {
  toast.error(title, {
    id: id ?? `error-${title}-${description ?? ''}`,
    description,
    duration: 7000,
  });
}

export function notifyWarning(title: string, description?: string, id?: string): void {
  toast.warning(title, {
    id: id ?? `warning-${title}`,
    description,
    duration: 5500,
  });
}

export function notifyInfo(title: string, description?: string, id?: string): void {
  toast.info(title, {
    id: id ?? `info-${title}`,
    description,
    duration: 4500,
  });
}
