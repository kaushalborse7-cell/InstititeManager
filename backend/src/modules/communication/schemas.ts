// Zod validation schemas for Module 11 — Communication Management.

import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const isoDateTimeRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const timeHmRegex = /^\d{2}:\d{2}$/;

export const messageTypeSchema = z.enum([
  'absence',
  'result',
  'fee_due',
  'receipt',
  'ptm',
  'ptm_reminder',
  'notice',
  'homework',
  'exam_reminder',
  'individual',
]);

export const dispatchStatusSchema = z.enum([
  'SCHEDULED',
  'READY',
  'LINK_GENERATED',
  'MANUALLY_SENT',
  'CANCELLED',
  'FAILED',
  'SUPPRESSED',
  'SKIPPED',
]);

export const noticeStatusSchema = z.enum(['draft', 'published', 'archived']);
export const templateStatusSchema = z.enum(['draft', 'approved', 'disabled']);
export const ptmEventStatusSchema = z.enum(['scheduled', 'completed', 'cancelled']);
export const ptmBookingStatusSchema = z.enum(['confirmed', 'cancelled', 'completed']);

export const positiveIntId = z.coerce.number().int().positive();

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const queueQuerySchema = paginationSchema.extend({
  status: dispatchStatusSchema.optional(),
  messageType: messageTypeSchema.optional(),
  batchId: positiveIntId.optional(),
  enrollmentId: positiveIntId.optional(),
  noticeId: positiveIntId.optional(),
  dueOnly: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(120).optional(),
});

export const createManualMessageSchema = z.object({
  enrollmentId: positiveIntId,
  messageType: messageTypeSchema.default('individual'),
  sourceType: z.string().trim().min(1).max(60).optional(),
  sourceId: positiveIntId.optional(),
  sourceVersion: z.coerce.number().int().positive().optional(),
  templateId: positiveIntId.optional(),
  language: z.string().trim().min(2).max(10).default('en'),
  messageBody: z.string().trim().min(1).max(4096).optional(),
  scheduledAt: z.string().regex(isoDateTimeRegex, 'Must be a valid ISO-8601 timestamp').optional(),
});

export const actionReasonSchema = z.object({
  reason: z.string().trim().min(1, 'Reason is required').max(500),
});

export const confirmSentSchema = z.object({
  expectedVersion: z.coerce.number().int().positive().optional(),
  note: z.string().trim().max(500).optional(),
});

export const previewMessageOverrideSchema = z.object({
  messageBody: z.string().trim().min(1).max(4096).optional(),
});

export const updateRecipientPhoneSchema = z.object({
  phone: z.string().trim().min(7, 'Phone number is too short').max(25, 'Phone number is too long'),
  guardianName: z.string().trim().min(1).max(120).optional(),
});

export const attendanceAlertsQuerySchema = paginationSchema.extend({
  batchId: positiveIntId.optional(),
  enrollmentId: positiveIntId.optional(),
  eventStatus: z.enum(['pending', 'cancelled', 'processed', 'failed', 'suppressed']).optional(),
  dateFrom: z.string().regex(isoDateRegex).optional(),
  dateTo: z.string().regex(isoDateRegex).optional(),
});

export const resultNotificationsQuerySchema = paginationSchema.extend({
  batchId: positiveIntId.optional(),
  examId: positiveIntId.optional(),
  enrollmentId: positiveIntId.optional(),
  eventStatus: z.enum(['pending', 'cancelled', 'processed', 'failed', 'suppressed']).optional(),
});

export const feeRemindersQuerySchema = paginationSchema.extend({
  batchId: positiveIntId.optional(),
  enrollmentId: positiveIntId.optional(),
  installmentStatus: z.enum(['overdue', 'upcoming', 'partial']).optional(),
  dueBefore: z.string().regex(isoDateRegex).optional(),
});

export const createFeeRemindersSchema = z
  .object({
    installmentIds: z.array(positiveIntId).min(1).max(100).optional(),
    batchId: positiveIntId.optional(),
    dueBefore: z.string().regex(isoDateRegex).optional(),
    scheduledAt: z.string().regex(isoDateTimeRegex).optional(),
    templateId: positiveIntId.optional(),
  })
  .refine(
    (d) => Boolean((d.installmentIds && d.installmentIds.length > 0) || d.batchId || d.dueBefore),
    { message: 'Provide installmentIds, batchId, or dueBefore to select fee reminders' },
  );

export const noticesQuerySchema = paginationSchema.extend({
  status: noticeStatusSchema.optional(),
  batchId: positiveIntId.optional(),
  search: z.string().trim().max(120).optional(),
});

export const createNoticeSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    body: z.string().trim().min(2).max(3500),
    audienceType: z.enum(['batch', 'all_active']).default('batch'),
    batchIds: z.array(positiveIntId).max(50).optional(),
    scheduledAt: z.string().regex(isoDateTimeRegex).optional(),
  })
  .refine(
    (d) => d.audienceType === 'all_active' || (d.batchIds !== undefined && d.batchIds.length > 0),
    { message: 'At least one batchId is required when audienceType is batch' },
  );

export const updateNoticeSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    body: z.string().trim().min(2).max(3500).optional(),
    audienceType: z.enum(['batch', 'all_active']).optional(),
    batchIds: z.array(positiveIntId).max(50).optional(),
    scheduledAt: z.string().regex(isoDateTimeRegex).nullable().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });

export const publishNoticeSchema = z.object({
  createManualQueue: z.boolean().default(true),
  deduplicateSiblings: z.boolean().default(true),
  scheduledAt: z.string().regex(isoDateTimeRegex).optional(),
  templateId: positiveIntId.optional(),
});

export const noticeRecipientsQuerySchema = paginationSchema.extend({
  status: dispatchStatusSchema.optional(),
  eligibility: z
    .enum([
      'eligible',
      'missing_guardian',
      'missing_phone',
      'invalid_phone',
      'missing_consent',
      'unverified_phone',
      'suppressed',
      'stale_source',
    ])
    .optional(),
});

export const templatesQuerySchema = paginationSchema.extend({
  category: z.string().trim().max(40).optional(),
  language: z.string().trim().max(10).optional(),
  status: templateStatusSchema.optional(),
});

export const createTemplateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9_]+$/, 'Template code must use lowercase letters, numbers, and underscores only'),
  category: messageTypeSchema,
  title: z.string().trim().min(2).max(120).optional(),
  language: z.string().trim().min(2).max(10).default('en'),
  body: z.string().trim().min(1).max(3500),
  status: templateStatusSchema.default('draft'),
});

export const updateTemplateSchema = z
  .object({
    title: z.string().trim().min(2).max(120).nullable().optional(),
    body: z.string().trim().min(1).max(3500).optional(),
    status: templateStatusSchema.optional(),
    category: messageTypeSchema.optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });

export const previewTemplateSchema = z.object({
  variables: z.record(z.string(), z.union([z.string(), z.number(), z.null()])).default({}),
});

export const ptmQuerySchema = paginationSchema.extend({
  batchId: positiveIntId.optional(),
  status: ptmEventStatusSchema.optional(),
  dateFrom: z.string().regex(isoDateRegex).optional(),
  dateTo: z.string().regex(isoDateRegex).optional(),
});

export const createPtmSchema = z.object({
  batchId: positiveIntId,
  title: z.string().trim().min(2).max(200),
  eventDate: z.string().regex(isoDateRegex, 'eventDate must be YYYY-MM-DD'),
  location: z.string().trim().max(200).optional(),
  instructions: z.string().trim().max(1000).optional(),
  slotDurationMinutes: z.coerce.number().int().min(5).max(120).default(15),
});

export const updatePtmSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    eventDate: z.string().regex(isoDateRegex).optional(),
    location: z.string().trim().max(200).nullable().optional(),
    instructions: z.string().trim().max(1000).nullable().optional(),
    status: ptmEventStatusSchema.optional(),
    slotDurationMinutes: z.coerce.number().int().min(5).max(120).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });

export const createPtmSlotSchema = z
  .object({
    teacherId: positiveIntId,
    startsAt: z.string().regex(isoDateTimeRegex, 'startsAt must be ISO-8601 timestamp'),
    endsAt: z.string().regex(isoDateTimeRegex, 'endsAt must be ISO-8601 timestamp'),
  })
  .refine((d) => Date.parse(d.endsAt) > Date.parse(d.startsAt), {
    message: 'endsAt must be after startsAt',
  });

export const generatePtmSlotsSchema = z
  .object({
    teacherId: positiveIntId,
    startTime: z.string().regex(timeHmRegex, 'startTime must be HH:MM (Asia/Kolkata)'),
    endTime: z.string().regex(timeHmRegex, 'endTime must be HH:MM (Asia/Kolkata)'),
    slotDurationMinutes: z.coerce.number().int().min(5).max(120).optional(),
    breakMinutes: z.coerce.number().int().min(0).max(60).default(0),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: 'endTime must be after startTime',
  });

export const ptmBookingsQuerySchema = paginationSchema.extend({
  status: ptmBookingStatusSchema.optional(),
  teacherId: positiveIntId.optional(),
});

export const createPtmBookingSchema = z.object({
  slotId: positiveIntId,
  enrollmentId: positiveIntId,
  guardianId: positiveIntId.optional(),
  createManualInvite: z.boolean().default(true),
});

export const reschedulePtmBookingSchema = z.object({
  newSlotId: positiveIntId,
  reason: z.string().trim().min(1).max(500).optional(),
});

export const remindersQuerySchema = paginationSchema.extend({
  messageType: z.enum(['fee_due', 'ptm_reminder', 'homework', 'exam_reminder', 'notice', 'individual']).optional(),
  status: dispatchStatusSchema.optional(),
  dueOnly: z.enum(['true', 'false']).optional(),
});

export const createReminderSchema = z.object({
  messageType: z.enum(['fee_due', 'ptm_reminder', 'homework', 'exam_reminder', 'individual']),
  enrollmentId: positiveIntId,
  sourceType: z.string().trim().min(1).max(60).default('manual'),
  sourceId: positiveIntId.optional(),
  scheduledAt: z.string().regex(isoDateTimeRegex, 'scheduledAt must be an ISO-8601 timestamp'),
  messageBody: z.string().trim().min(1).max(4096).optional(),
  templateId: positiveIntId.optional(),
});

export const updateReminderSchema = z
  .object({
    scheduledAt: z.string().regex(isoDateTimeRegex).optional(),
    messageBody: z.string().trim().min(1).max(4096).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide scheduledAt or messageBody to update' });

export const historyQuerySchema = paginationSchema.extend({
  recordSource: z.enum(['all', 'manual_dispatch', 'provider_event']).default('all'),
  messageType: z.string().trim().max(40).optional(),
  batchId: positiveIntId.optional(),
  enrollmentId: positiveIntId.optional(),
  status: z.string().trim().max(40).optional(),
  dateFrom: z.string().regex(isoDateRegex).optional(),
  dateTo: z.string().regex(isoDateRegex).optional(),
});

export const inboxQuerySchema = paginationSchema.extend({
  unreadOnly: z.enum(['true', 'false']).optional(),
});
