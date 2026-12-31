import { z } from 'zod';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const isoTimestampSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid ISO-8601 timestamp');

export const positiveIntIdSchema = z.coerce.number().int().positive();

export const attendanceMarkStatusSchema = z.enum(['present', 'absent', 'late', 'leave', 'excused']);

export const sessionStatusFilterSchema = z.enum(['draft', 'submitted', 'finalized', 'cancelled']);

export const listSessionsQuerySchema = z.object({
  date: dateStringSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
  subjectId: positiveIntIdSchema.optional(),
  status: sessionStatusFilterSchema.optional(),
  type: z.enum(['lecture', 'daily']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const createSessionSchema = z
  .object({
    lectureId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    attendanceDate: dateStringSchema.optional(),
  })
  .refine(
    (data) =>
      (data.lectureId !== undefined && data.batchId === undefined && data.attendanceDate === undefined) ||
      (data.lectureId === undefined && data.batchId !== undefined && data.attendanceDate !== undefined),
    {
      message:
        'Provide either lectureId (for lecture attendance) OR both batchId and attendanceDate (for standalone daily register)',
    },
  );

export const draftMarkItemSchema = z.object({
  enrollmentId: positiveIntIdSchema,
  status: attendanceMarkStatusSchema,
  arrivalAt: isoTimestampSchema.nullable().optional(),
  remarks: z.string().trim().max(500).nullable().optional(),
});

export const saveDraftSchema = z.object({
  records: z.array(draftMarkItemSchema).min(1, 'At least one attendance record is required'),
});

export const finalizeSessionSchema = z
  .object({
    records: z.array(draftMarkItemSchema).optional(),
  })
  .optional();

export const registerQuerySchema = z.object({
  dateFrom: dateStringSchema.optional(),
  dateTo: dateStringSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
  subjectId: positiveIntIdSchema.optional(),
  studentId: positiveIntIdSchema.optional(),
  status: attendanceMarkStatusSchema.optional(),
  type: z.enum(['lecture', 'daily']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const correctRecordSchema = z.object({
  newStatus: attendanceMarkStatusSchema,
  reason: z.string().trim().min(3, 'Correction reason must be at least 3 characters').max(500),
  arrivalAt: isoTimestampSchema.nullable().optional(),
  remarks: z.string().trim().max(500).nullable().optional(),
});

export const listLeavesQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  batchId: positiveIntIdSchema.optional(),
  studentId: positiveIntIdSchema.optional(),
  dateFrom: dateStringSchema.optional(),
  dateTo: dateStringSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const createLeaveSchema = z
  .object({
    enrollmentId: positiveIntIdSchema.optional(),
    fromDate: dateStringSchema,
    toDate: dateStringSchema,
    reason: z.string().trim().min(3, 'Leave reason must be at least 3 characters').max(1000),
    documentKey: z.string().trim().max(255).optional(),
  })
  .refine((data) => data.toDate >= data.fromDate, {
    message: 'toDate must be on or after fromDate',
    path: ['toDate'],
  });

export const decideLeaveSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  decisionNote: z.string().trim().max(500).optional(),
});

export const lateEntrySchema = z.object({
  arrivalAt: isoTimestampSchema,
  reason: z.string().trim().min(2, 'Reason is required').max(500),
});

export const lateSummaryQuerySchema = z.object({
  dateFrom: dateStringSchema.optional(),
  dateTo: dateStringSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
  minCount: z.coerce.number().int().min(1).default(1),
});

export const listAlertsQuerySchema = z.object({
  status: z.enum(['pending', 'cancelled', 'processed', 'failed', 'suppressed', 'sent', 'delivered']).optional(),
  batchId: positiveIntIdSchema.optional(),
  studentId: positiveIntIdSchema.optional(),
  dateFrom: dateStringSchema.optional(),
  dateTo: dateStringSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const updateRulesSchema = z.object({
  minimumAttendancePercent: z.number().int().min(0).max(100).optional(),
  absenceDelayMinutes: z.number().int().min(0).max(1440).optional(),
  correctionWindowMinutes: z.number().int().min(0).max(1440).optional(),
  lateGracePeriodMinutes: z.number().int().min(0).max(180).optional(),
  workingDays: z
    .array(z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']))
    .min(1)
    .max(7)
    .optional(),
});
