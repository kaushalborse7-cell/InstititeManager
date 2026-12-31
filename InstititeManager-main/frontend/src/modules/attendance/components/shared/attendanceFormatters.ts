import type { StatusTone } from '@/types/common';
import type { WorkingDay } from '../../types/attendance.types';

export const WORKING_DAY_OPTIONS: Array<{ value: WorkingDay; label: string; shortLabel: string }> = [
  { value: 'mon', label: 'Monday', shortLabel: 'Mon' },
  { value: 'tue', label: 'Tuesday', shortLabel: 'Tue' },
  { value: 'wed', label: 'Wednesday', shortLabel: 'Wed' },
  { value: 'thu', label: 'Thursday', shortLabel: 'Thu' },
  { value: 'fri', label: 'Friday', shortLabel: 'Fri' },
  { value: 'sat', label: 'Saturday', shortLabel: 'Sat' },
  { value: 'sun', label: 'Sunday', shortLabel: 'Sun' },
];

export const MARK_STATUS_OPTIONS = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Late' },
  { value: 'leave', label: 'Leave' },
  { value: 'excused', label: 'Excused (stored as Leave)' },
] as const;

export function getMarkStatusMeta(status: string | null | undefined): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'present':
      return { label: 'Present', tone: 'success' };
    case 'absent':
      return { label: 'Absent', tone: 'danger' };
    case 'late':
      return { label: 'Late', tone: 'warning' };
    case 'leave':
      return { label: 'Leave', tone: 'info' };
    case 'excused':
      return { label: 'Excused', tone: 'info' };
    default:
      return { label: 'Unmarked', tone: 'neutral' };
  }
}

export function getSessionStatusMeta(status: string | null | undefined): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'draft':
      return { label: 'Draft', tone: 'warning' };
    case 'submitted':
    case 'finalized':
      return { label: 'Finalized', tone: 'success' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'danger' };
    default:
      return { label: status || 'Unknown', tone: 'neutral' };
  }
}

export function getLeaveStatusMeta(status: string | null | undefined): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'pending':
      return { label: 'Pending', tone: 'warning' };
    case 'approved':
      return { label: 'Approved', tone: 'success' };
    case 'rejected':
      return { label: 'Rejected', tone: 'danger' };
    default:
      return { label: status || 'Unknown', tone: 'neutral' };
  }
}

export function getAlertStatusMeta(status: string | null | undefined): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'pending':
      return { label: 'Pending', tone: 'warning' };
    case 'processed':
      return { label: 'Processed', tone: 'info' };
    case 'sent':
    case 'accepted':
      return { label: 'Sent', tone: 'info' };
    case 'delivered':
      return { label: 'Delivered', tone: 'success' };
    case 'failed':
      return { label: 'Failed', tone: 'danger' };
    case 'suppressed':
      return { label: 'Suppressed', tone: 'neutral' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'neutral' };
    default:
      return { label: status ? status : '—', tone: 'neutral' };
  }
}

/**
 * Converts a browser datetime-local input value (e.g. "2026-12-28T09:15")
 * into a UTC ISO-8601 string without milliseconds (matching backend format).
 */
export function localDateTimeToUtcIso(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Converts a UTC ISO-8601 timestamp into a datetime-local input value
 * representing the user's local timezone.
 */
export function utcIsoToLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
  }
  return fallback;
}
