import type { StatusTone } from '@/types/common';
import { formatShortDate, formatTimeInInstituteTZ } from '@/utils/formatters';

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  return `${formatShortDate(value)}, ${formatTimeInInstituteTZ(value)}`;
}

export function getExamStatusMeta(status: string): { label: string; tone: StatusTone } {
  switch (status) {
    case 'published':
      return { label: 'Published', tone: 'success' };
    case 'completed':
      return { label: 'Completed', tone: 'info' };
    case 'scheduled':
      return { label: 'Scheduled', tone: 'info' };
    case 'draft':
      return { label: 'Draft', tone: 'warning' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'danger' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getWorkflowStateMeta(state: string): { label: string; tone: StatusTone } {
  switch (state) {
    case 'published':
      return { label: 'Published', tone: 'success' };
    case 'verified':
      return { label: 'Verified', tone: 'info' };
    case 'locked':
      return { label: 'Locked', tone: 'neutral' };
    case 'draft':
      return { label: 'Draft', tone: 'warning' };
    default:
      return { label: state, tone: 'neutral' };
  }
}

export function getEligibilityMeta(status: string): { label: string; tone: StatusTone } {
  switch (status) {
    case 'eligible':
      return { label: 'Eligible', tone: 'success' };
    case 'exempted':
      return { label: 'Exempted', tone: 'info' };
    case 'absent':
      return { label: 'Absent', tone: 'danger' };
    case 'rescheduled':
      return { label: 'Rescheduled', tone: 'warning' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getOutcomeMeta(outcome: string): { label: string; tone: StatusTone } {
  switch (outcome) {
    case 'pass':
      return { label: 'Pass', tone: 'success' };
    case 'fail':
      return { label: 'Fail', tone: 'danger' };
    case 'absent':
      return { label: 'Absent', tone: 'danger' };
    case 'exempted':
      return { label: 'Exempted', tone: 'info' };
    case 'pending':
      return { label: 'Pending', tone: 'warning' };
    default:
      return { label: outcome, tone: 'neutral' };
  }
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function localDateTimeToUtcIso(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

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
    if (typeof msg === 'string' && msg.trim().length > 0) return msg;
  }
  return fallback;
}
