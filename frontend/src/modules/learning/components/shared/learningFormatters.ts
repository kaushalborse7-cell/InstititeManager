import type { StatusTone } from '@/types/common';

export const MATERIAL_TYPE_LABELS: Record<string, string> = {
  notes: 'Notes',
  pdf: 'PDF',
  image: 'Image',
  video_link: 'Video Link',
  external_link: 'External Link',
};

export function getMaterialStatusMeta(status: string): { label: string; tone: StatusTone } {
  switch (status) {
    case 'published':
      return { label: 'Published', tone: 'success' };
    case 'draft':
      return { label: 'Draft', tone: 'warning' };
    case 'archived':
      return { label: 'Archived', tone: 'neutral' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getAssignmentStatusMeta(status: string): { label: string; tone: StatusTone } {
  switch (status) {
    case 'published':
      return { label: 'Published', tone: 'success' };
    case 'scheduled':
      return { label: 'Scheduled', tone: 'info' };
    case 'draft':
      return { label: 'Draft', tone: 'warning' };
    case 'closed':
      return { label: 'Closed', tone: 'neutral' };
    case 'archived':
      return { label: 'Archived', tone: 'neutral' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getSubmissionStatusMeta(status: string): { label: string; tone: StatusTone } {
  switch (status) {
    case 'reviewed':
      return { label: 'Reviewed', tone: 'success' };
    case 'submitted':
      return { label: 'Submitted', tone: 'info' };
    case 'resubmitted':
      return { label: 'Resubmitted', tone: 'info' };
    case 'late':
      return { label: 'Late', tone: 'warning' };
    case 'returned':
      return { label: 'Returned', tone: 'danger' };
    case 'pending':
      return { label: 'Pending', tone: 'warning' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getDoubtStatusMeta(status: string): { label: string; tone: StatusTone } {
  switch (status) {
    case 'resolved':
      return { label: 'Resolved', tone: 'success' };
    case 'reopened':
      return { label: 'Reopened', tone: 'warning' };
    case 'open':
      return { label: 'Open', tone: 'info' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getTopicStatusMeta(status: string): { label: string; tone: StatusTone } {
  switch (status) {
    case 'taught':
      return { label: 'Taught', tone: 'success' };
    case 'in_progress':
      return { label: 'In Progress', tone: 'warning' };
    case 'pending':
      return { label: 'Pending', tone: 'neutral' };
    default:
      return { label: status, tone: 'neutral' };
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

export function parseBatchIdsCsv(raw: string | undefined): number[] | undefined {
  if (!raw || !raw.trim()) return undefined;
  const ids = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  return ids.length > 0 ? Array.from(new Set(ids)) : undefined;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) return msg;
  }
  return fallback;
}
