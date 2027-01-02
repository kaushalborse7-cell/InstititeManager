import type {
  AdmissionStatus,
  DemoClassStatus,
  DocumentVerificationStatus,
  EnquiryStatus,
  EnrollmentStatus,
  FollowupStatus,
  StudentStatus,
  UserAccountStatus,
} from '../../types/admissions.types';

const istDateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const istDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${istDateTimeFormatter.format(parsed)} IST`;
}

export function formatIstDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00Z` : dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return istDateFormatter.format(parsed);
}

export function toIsoFromLocalInput(value: string): string {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function enquiryStatusTone(status: EnquiryStatus): BadgeTone {
  switch (status) {
    case 'converted':
      return 'success';
    case 'demo':
      return 'info';
    case 'contacted':
      return 'warning';
    case 'closed':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function followupStatusTone(status: FollowupStatus, isOverdue?: boolean): BadgeTone {
  if (isOverdue && status === 'pending') return 'danger';
  switch (status) {
    case 'completed':
      return 'success';
    case 'pending':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function demoStatusTone(status: DemoClassStatus): BadgeTone {
  switch (status) {
    case 'attended':
      return 'success';
    case 'scheduled':
      return 'info';
    case 'missed':
      return 'warning';
    default:
      return 'danger';
  }
}

export function admissionStatusTone(status: AdmissionStatus): BadgeTone {
  switch (status) {
    case 'approved':
      return 'success';
    case 'pending':
      return 'warning';
    default:
      return 'danger';
  }
}

export function enrollmentStatusTone(status: EnrollmentStatus): BadgeTone {
  switch (status) {
    case 'active':
      return 'success';
    case 'completed':
      return 'info';
    case 'transferred':
      return 'warning';
    default:
      return 'danger';
  }
}

export function documentStatusTone(status?: DocumentVerificationStatus): BadgeTone {
  switch (status) {
    case 'verified':
      return 'success';
    case 'rejected':
      return 'danger';
    default:
      return 'warning';
  }
}

export function userStatusTone(status: UserAccountStatus | StudentStatus): BadgeTone {
  switch (status) {
    case 'active':
      return 'success';
    case 'pending':
    case 'graduated':
      return 'warning';
    default:
      return 'danger';
  }
}

export function humanizeLabel(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
