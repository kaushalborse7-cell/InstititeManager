import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();

const isoTimestampSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid ISO-8601 timestamp');

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
  }, 'Must be a valid calendar date');

const timeStringSchema = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:MM format');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const lectureStatusSchema = z.enum(['scheduled', 'completed', 'cancelled']);

// ---------------------------------------------------------------------------
// 1. Lecture Scheduling & Conflict Check
// ---------------------------------------------------------------------------

export const listLecturesQuerySchema = paginationQuerySchema.extend({
  batchId: positiveIntIdSchema.optional(),
  teacherId: positiveIntIdSchema.optional(),
  roomId: positiveIntIdSchema.optional(),
  subjectId: positiveIntIdSchema.optional(),
  branchId: positiveIntIdSchema.optional(),
  status: lectureStatusSchema.optional(),
  fromDate: dateStringSchema.optional(),
  toDate: dateStringSchema.optional(),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const createLectureSchema = z
  .object({
    batchSubjectId: positiveIntIdSchema,
    teacherId: positiveIntIdSchema,
    roomId: positiveIntIdSchema,
    startsAt: isoTimestampSchema,
    endsAt: isoTimestampSchema,
    enforceAvailability: z.boolean().default(true),
    allowHoliday: z.boolean().default(false),
  })
  .refine((d) => Date.parse(d.endsAt) > Date.parse(d.startsAt), {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });

export const updateLectureSchema = z
  .object({
    batchSubjectId: positiveIntIdSchema.optional(),
    teacherId: positiveIntIdSchema.optional(),
    roomId: positiveIntIdSchema.optional(),
    startsAt: isoTimestampSchema.optional(),
    endsAt: isoTimestampSchema.optional(),
    status: z.enum(['scheduled', 'completed', 'cancelled']).optional(),
    enforceAvailability: z.boolean().default(true),
    allowHoliday: z.boolean().default(false),
  })
  .refine(
    (d) =>
      d.batchSubjectId !== undefined ||
      d.teacherId !== undefined ||
      d.roomId !== undefined ||
      d.startsAt !== undefined ||
      d.endsAt !== undefined ||
      d.status !== undefined,
    'Provide at least one field to update',
  );

export const rescheduleLectureSchema = z
  .object({
    startsAt: isoTimestampSchema,
    endsAt: isoTimestampSchema,
    teacherId: positiveIntIdSchema.optional(),
    roomId: positiveIntIdSchema.optional(),
    reason: z.string().trim().max(500).optional(),
    enforceAvailability: z.boolean().default(true),
    allowHoliday: z.boolean().default(false),
  })
  .refine((d) => Date.parse(d.endsAt) > Date.parse(d.startsAt), {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });

export const cancelLectureSchema = z
  .object({
    reason: z.string().trim().max(500).optional(),
  })
  .optional();

export const createRecurringLecturesSchema = z
  .object({
    batchSubjectId: positiveIntIdSchema,
    teacherId: positiveIntIdSchema,
    roomId: positiveIntIdSchema,
    startDate: dateStringSchema,
    endDate: dateStringSchema,
    weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    timezoneOffsetMinutes: z.number().int().min(-720).max(840).default(330), // IST = +330
    skipHolidays: z.boolean().default(true),
    enforceAvailability: z.boolean().default(true),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  })
  .refine((d) => d.endTime > d.startTime, {
    message: 'endTime must be after startTime',
    path: ['endTime'],
  });

export const checkConflictsSchema = z
  .object({
    batchSubjectId: positiveIntIdSchema,
    teacherId: positiveIntIdSchema,
    roomId: positiveIntIdSchema,
    startsAt: isoTimestampSchema,
    endsAt: isoTimestampSchema,
    excludeLectureId: positiveIntIdSchema.optional(),
    enforceAvailability: z.boolean().default(true),
  })
  .refine((d) => Date.parse(d.endsAt) > Date.parse(d.startsAt), {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });

// ---------------------------------------------------------------------------
// 2. Daily, Weekly, Teacher, Room & Exam Views
// ---------------------------------------------------------------------------

export const dailyTimetableQuerySchema = z.object({
  date: dateStringSchema,
  batchId: positiveIntIdSchema.optional(),
  teacherId: positiveIntIdSchema.optional(),
  roomId: positiveIntIdSchema.optional(),
  branchId: positiveIntIdSchema.optional(),
  includeCancelled: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .transform((v) => v === true || v === 'true' || v === '1')
    .optional(),
});

export const weeklyTimetableQuerySchema = z.object({
  weekStart: dateStringSchema,
  batchId: positiveIntIdSchema.optional(),
  teacherId: positiveIntIdSchema.optional(),
  roomId: positiveIntIdSchema.optional(),
  branchId: positiveIntIdSchema.optional(),
  includeCancelled: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .transform((v) => v === true || v === 'true' || v === '1')
    .optional(),
});

export const resourceScheduleQuerySchema = z.object({
  fromDate: dateStringSchema.optional(),
  toDate: dateStringSchema.optional(),
  includeCancelled: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .transform((v) => v === true || v === 'true' || v === '1')
    .optional(),
});

export const listExamScheduleQuerySchema = z.object({
  batchId: positiveIntIdSchema.optional(),
  roomId: positiveIntIdSchema.optional(),
  fromDate: dateStringSchema.optional(),
  toDate: dateStringSchema.optional(),
});

// ---------------------------------------------------------------------------
// 3. Academic Calendar
// ---------------------------------------------------------------------------

export const listCalendarQuerySchema = z.object({
  branchId: positiveIntIdSchema.optional(),
  kind: z.enum(['holiday', 'event', 'working_day']).optional(),
  fromDate: dateStringSchema.optional(),
  toDate: dateStringSchema.optional(),
});

export const createCalendarEventSchema = z.object({
  branchId: positiveIntIdSchema,
  eventDate: dateStringSchema,
  title: z.string().trim().min(2).max(150),
  kind: z.enum(['holiday', 'event', 'working_day']),
});
