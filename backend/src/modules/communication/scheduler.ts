// Pure scheduling, source revalidation, and Asia/Kolkata date/time helpers for Module 11.
// No automatic background WhatsApp sending exists; this module evaluates manual readiness only.

import type { ManualDispatchStatus, SourceEvaluationResult } from './types';

/**
 * Check whether a scheduled ISO timestamp is due at or before the reference timestamp.
 */
export function isDueNow(scheduledAt: string | null, referenceIso: string): boolean {
  if (!scheduledAt) return true;
  const scheduledMs = Date.parse(scheduledAt);
  const refMs = Date.parse(referenceIso);
  if (Number.isNaN(scheduledMs) || Number.isNaN(refMs)) return false;
  return scheduledMs <= refMs;
}

/**
 * Convert an Asia/Kolkata wall-clock date (YYYY-MM-DD) and time (HH:MM) to UTC ISO-8601 string.
 * IST is fixed UTC+05:30 with no daylight saving transitions.
 */
export function kolkataDateTimeToUtcIso(dateYmd: string, timeHm: string): string {
  const isoWithOffset = `${dateYmd}T${timeHm}:00+05:30`;
  const parsed = new Date(isoWithOffset);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid Asia/Kolkata date/time: ${dateYmd} ${timeHm}`);
  }
  return parsed.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const kolkataTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

export function formatUtcIsoAsKolkataTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return kolkataTimeFormatter.format(parsed);
}

/**
 * Revalidate an absence alert against its authoritative attendance record, session, and leave state.
 */
export function evaluateAbsenceSource(input: {
  recordExists: boolean;
  recordStatus: string | null;
  recordVersion: number | null;
  sessionStatus: string | null;
  expectedSourceVersion: number;
  hasApprovedLeave: boolean;
}): SourceEvaluationResult {
  if (!input.recordExists) {
    return { valid: false, shouldCancel: true, reason: 'Attendance record no longer exists' };
  }
  if (input.sessionStatus !== 'submitted') {
    return { valid: false, shouldCancel: true, reason: `Attendance session is ${input.sessionStatus ?? 'unavailable'}, not submitted` };
  }
  if (input.recordStatus !== 'absent') {
    return { valid: false, shouldCancel: true, reason: `Attendance status changed to ${input.recordStatus ?? 'unknown'}` };
  }
  if (input.hasApprovedLeave) {
    return { valid: false, shouldCancel: true, reason: 'Approved student leave covers this attendance date' };
  }
  if (input.recordVersion !== null && input.recordVersion !== input.expectedSourceVersion) {
    return {
      valid: false,
      shouldCancel: true,
      reason: `Attendance record version changed (${input.expectedSourceVersion} -> ${input.recordVersion})`,
    };
  }
  return { valid: true, shouldCancel: false, reason: null };
}

/**
 * Revalidate a result notification against the latest result_publications entry.
 */
export function evaluateResultSource(input: {
  publicationExists: boolean;
  publicationStatus: string | null;
  latestVersion: number | null;
  expectedSourceVersion: number;
  releaseAt: string | null;
  referenceIso: string;
}): SourceEvaluationResult {
  if (!input.publicationExists) {
    return { valid: false, shouldCancel: true, reason: 'Result publication no longer exists' };
  }
  if (input.publicationStatus !== 'published') {
    return { valid: false, shouldCancel: true, reason: `Result publication is ${input.publicationStatus ?? 'unpublished'}` };
  }
  if (input.latestVersion !== null && input.latestVersion !== input.expectedSourceVersion) {
    return {
      valid: false,
      shouldCancel: true,
      reason: `Result was republished (version ${input.expectedSourceVersion} -> ${input.latestVersion})`,
    };
  }
  if (input.releaseAt && Date.parse(input.releaseAt) > Date.parse(input.referenceIso)) {
    return { valid: false, shouldCancel: false, reason: `Result release time has not arrived (${input.releaseAt})` };
  }
  return { valid: true, shouldCancel: false, reason: null };
}

/**
 * Revalidate a fee reminder against authoritative integer-paise balance.
 */
export function evaluateFeeReminderSource(input: {
  installmentExists: boolean;
  feePlanStatus: string | null;
  outstandingPaise: number;
}): SourceEvaluationResult {
  if (!input.installmentExists) {
    return { valid: false, shouldCancel: true, reason: 'Fee installment no longer exists' };
  }
  if (input.feePlanStatus !== 'active') {
    return { valid: false, shouldCancel: true, reason: `Student fee plan is ${input.feePlanStatus ?? 'inactive'}` };
  }
  if (input.outstandingPaise <= 0) {
    return { valid: false, shouldCancel: true, reason: 'Fee installment is already fully paid' };
  }
  return { valid: true, shouldCancel: false, reason: null };
}

/**
 * Revalidate a PTM booking reminder/invite against booking and event status.
 */
export function evaluatePtmBookingSource(input: {
  bookingExists: boolean;
  bookingStatus: string | null;
  eventStatus: string | null;
}): SourceEvaluationResult {
  if (!input.bookingExists) {
    return { valid: false, shouldCancel: true, reason: 'PTM booking no longer exists' };
  }
  if (input.eventStatus === 'cancelled') {
    return { valid: false, shouldCancel: true, reason: 'PTM event has been cancelled' };
  }
  if (input.bookingStatus !== 'confirmed') {
    return { valid: false, shouldCancel: true, reason: `PTM booking is ${input.bookingStatus ?? 'inactive'}` };
  }
  return { valid: true, shouldCancel: false, reason: null };
}

/**
 * Guard valid manual dispatch state transitions.
 */
export const ALLOWED_MANUAL_TRANSITIONS: Record<ManualDispatchStatus, readonly ManualDispatchStatus[]> = {
  SCHEDULED: ['READY', 'LINK_GENERATED', 'CANCELLED', 'SKIPPED', 'FAILED', 'SUPPRESSED'],
  READY: ['LINK_GENERATED', 'MANUALLY_SENT', 'SKIPPED', 'FAILED', 'CANCELLED', 'SUPPRESSED'],
  LINK_GENERATED: ['LINK_GENERATED', 'MANUALLY_SENT', 'SKIPPED', 'FAILED', 'CANCELLED'],
  MANUALLY_SENT: [],
  CANCELLED: [],
  FAILED: ['READY', 'CANCELLED'],
  SKIPPED: ['READY', 'CANCELLED'],
  SUPPRESSED: [],
};

export function canTransitionManualStatus(
  from: ManualDispatchStatus,
  to: ManualDispatchStatus,
): boolean {
  return ALLOWED_MANUAL_TRANSITIONS[from].includes(to);
}

/**
 * Generate non-overlapping slot windows within an Asia/Kolkata start/end window.
 */
export function computeSlotWindows(
  eventDate: string,
  startTimeHm: string,
  endTimeHm: string,
  slotDurationMinutes: number,
  breakMinutes: number,
): Array<{ startsAt: string; endsAt: string }> {
  const [sh, sm] = startTimeHm.split(':').map(Number);
  const [eh, em] = endTimeHm.split(':').map(Number);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  const windows: Array<{ startsAt: string; endsAt: string }> = [];

  let cursor = startMin;
  while (cursor + slotDurationMinutes <= endMin) {
    const sH = String(Math.floor(cursor / 60)).padStart(2, '0');
    const sM = String(cursor % 60).padStart(2, '0');
    const slotEnd = cursor + slotDurationMinutes;
    const eH = String(Math.floor(slotEnd / 60)).padStart(2, '0');
    const eM = String(slotEnd % 60).padStart(2, '0');
    windows.push({
      startsAt: kolkataDateTimeToUtcIso(eventDate, `${sH}:${sM}`),
      endsAt: kolkataDateTimeToUtcIso(eventDate, `${eH}:${eM}`),
    });
    cursor = slotEnd + breakMinutes;
  }
  return windows;
}
