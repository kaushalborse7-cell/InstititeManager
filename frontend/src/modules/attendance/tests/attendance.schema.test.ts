import { describe, expect, it } from 'vitest';
import {
  correctRecordFormSchema,
  createLeaveFormSchema,
  createSessionSchema,
  decideLeaveFormSchema,
  lateEntryFormSchema,
  saveDraftSchema,
  updateRulesFormSchema,
} from '../schemas/attendance.schema';

describe('attendance schemas', () => {
  it('enforces XOR rule on createSessionSchema', () => {
    expect(createSessionSchema.safeParse({ lectureId: 10 }).success).toBe(true);
    expect(
      createSessionSchema.safeParse({ batchId: 2, attendanceDate: '2026-12-28' }).success,
    ).toBe(true);
    expect(
      createSessionSchema.safeParse({
        lectureId: 10,
        batchId: 2,
        attendanceDate: '2026-12-28',
      }).success,
    ).toBe(false);
    expect(createSessionSchema.safeParse({ batchId: 2 }).success).toBe(false);
    expect(createSessionSchema.safeParse({}).success).toBe(false);
  });

  it('requires at least one record in saveDraftSchema', () => {
    expect(saveDraftSchema.safeParse({ records: [] }).success).toBe(false);
    expect(
      saveDraftSchema.safeParse({
        records: [{ enrollmentId: 1, status: 'present', remarks: null }],
      }).success,
    ).toBe(true);
  });

  it('validates correctRecordFormSchema reason length', () => {
    expect(correctRecordFormSchema.safeParse({ newStatus: 'present', reason: 'ab' }).success).toBe(
      false,
    );
    expect(
      correctRecordFormSchema.safeParse({ newStatus: 'absent', reason: 'Corrected after roll call' })
        .success,
    ).toBe(true);
  });

  it('enforces toDate >= fromDate on createLeaveFormSchema', () => {
    expect(
      createLeaveFormSchema.safeParse({
        enrollmentId: '3',
        fromDate: '2026-12-28',
        toDate: '2026-12-27',
        reason: 'Medical checkup',
      }).success,
    ).toBe(false);
    expect(
      createLeaveFormSchema.safeParse({
        enrollmentId: '3',
        fromDate: '2026-12-28',
        toDate: '2026-12-30',
        reason: 'Medical checkup',
      }).success,
    ).toBe(true);
  });

  it('validates decideLeaveFormSchema and lateEntryFormSchema', () => {
    expect(decideLeaveFormSchema.safeParse({ decision: 'approved' }).success).toBe(true);
    expect(decideLeaveFormSchema.safeParse({ decision: 'pending' }).success).toBe(false);

    expect(
      lateEntryFormSchema.safeParse({
        recordId: 5,
        arrivalAt: '2026-12-28T09:15',
        reason: 'Traffic',
      }).success,
    ).toBe(true);
    expect(
      lateEntryFormSchema.safeParse({
        recordId: 5,
        arrivalAt: 'invalid-date',
        reason: 'x',
      }).success,
    ).toBe(false);
  });

  it('validates updateRulesFormSchema bounds', () => {
    expect(
      updateRulesFormSchema.safeParse({
        minimumAttendancePercent: 75,
        absenceDelayMinutes: 15,
        correctionWindowMinutes: 15,
        lateGracePeriodMinutes: 10,
        workingDays: ['mon', 'tue'],
      }).success,
    ).toBe(true);

    expect(
      updateRulesFormSchema.safeParse({
        minimumAttendancePercent: 105,
        absenceDelayMinutes: 15,
        correctionWindowMinutes: 15,
        lateGracePeriodMinutes: 10,
        workingDays: ['mon'],
      }).success,
    ).toBe(false);

    expect(
      updateRulesFormSchema.safeParse({
        minimumAttendancePercent: 75,
        absenceDelayMinutes: 15,
        correctionWindowMinutes: 15,
        lateGracePeriodMinutes: 10,
        workingDays: [],
      }).success,
    ).toBe(false);
  });
});
