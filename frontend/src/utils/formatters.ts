import { formatDistanceToNow } from 'date-fns';
import { APP_CONFIG } from '@/config/app';

const EM_DASH = '—';

export function formatValueOrDash(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return EM_DASH;
  }
  return String(value);
}

export function formatCurrencyINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return EM_DASH;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumberIN(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return EM_DASH;
  }
  return new Intl.NumberFormat('en-IN').format(value);
}

export function formatPercentage(
  value: number | null | undefined,
  decimals = 1,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return EM_DASH;
  }
  const fixed = Number.isInteger(value) ? value.toString() : value.toFixed(decimals);
  return `${fixed}%`;
}

export function formatDateInInstituteTZ(
  date: Date | string | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  },
  timeZone: string = APP_CONFIG.timezone,
): string {
  if (!date) return EM_DASH;
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return EM_DASH;
  return new Intl.DateTimeFormat('en-IN', { ...options, timeZone }).format(parsed);
}

export function formatShortDate(
  date: Date | string | null | undefined,
  timeZone: string = APP_CONFIG.timezone,
): string {
  return formatDateInInstituteTZ(
    date,
    { day: '2-digit', month: 'short', year: 'numeric' },
    timeZone,
  );
}

export function formatTimeInInstituteTZ(
  date: Date | string | null | undefined,
  timeZone: string = APP_CONFIG.timezone,
): string {
  return formatDateInInstituteTZ(
    date,
    { hour: '2-digit', minute: '2-digit', hour12: true },
    timeZone,
  );
}

export function formatRelativeTime(date: Date | string | null | undefined): string {
  if (!date) return EM_DASH;
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return EM_DASH;
  return formatDistanceToNow(parsed, { addSuffix: true });
}

export function getTimeGreeting(
  date: Date = new Date(),
  timeZone: string = APP_CONFIG.timezone,
): string {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone,
  }).format(date);
  const hour = Number.parseInt(hourStr, 10);

  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
