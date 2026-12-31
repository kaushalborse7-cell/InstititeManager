import { z } from 'zod';
import { ALLOWED_REPORT_KEYS } from './types';

// ---------------------------------------------------------------------------
// Module 12 — Reports & Analytics Zod Validation Schemas
// ---------------------------------------------------------------------------

export const positiveIntIdSchema = z.coerce.number().int().positive();

const isoCalendarDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
  }, 'Must be a valid calendar date');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const datePresetSchema = z.enum([
  'today',
  'yesterday',
  'current_week',
  'previous_week',
  'current_month',
  'previous_month',
  'current_academic_year',
  'custom',
]);

export const reportKeySchema = z.enum(ALLOWED_REPORT_KEYS);
export const exportFormatSchema = z.enum(['pdf', 'xlsx']);

function checkDateRange(
  data: { dateFrom?: string; dateTo?: string },
  ctx: z.RefinementCtx,
): void {
  if (data.dateFrom && data.dateTo && data.dateFrom > data.dateTo) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'dateFrom cannot be after dateTo',
      path: ['dateFrom'],
    });
  }
}

export const feeReportFilterSchema = z
  .object({
    academicYearId: positiveIntIdSchema.optional(),
    branchId: positiveIntIdSchema.optional(),
    courseId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    studentId: positiveIntIdSchema.optional(),
    enrollmentId: positiveIntIdSchema.optional(),
    method: z.enum(['cash', 'upi', 'bank', 'cheque', 'razorpay']).optional(),
    status: z.enum(['pending', 'confirmed', 'failed']).optional(),
    datePreset: datePresetSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(['receivedAt', 'amountPaise', 'studentName', 'batchName']).default('receivedAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .superRefine(checkDateRange);

export const feeOutstandingFilterSchema = z
  .object({
    academicYearId: positiveIntIdSchema.optional(),
    branchId: positiveIntIdSchema.optional(),
    courseId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    studentId: positiveIntIdSchema.optional(),
    enrollmentId: positiveIntIdSchema.optional(),
    status: z.enum(['paid', 'partial', 'overdue', 'upcoming']).optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z
      .enum(['dueDate', 'outstandingPaise', 'overdueDays', 'studentName', 'batchName'])
      .default('dueDate'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .superRefine(checkDateRange);

export const attendanceReportFilterSchema = z
  .object({
    academicYearId: positiveIntIdSchema.optional(),
    branchId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    subjectId: positiveIntIdSchema.optional(),
    studentId: positiveIntIdSchema.optional(),
    enrollmentId: positiveIntIdSchema.optional(),
    status: z.enum(['present', 'absent', 'late', 'leave']).optional(),
    attendanceMode: z.enum(['lecture', 'daily', 'separate']).default('separate'),
    period: z.enum(['daily', 'weekly', 'monthly']).default('monthly'),
    thresholdPercent: z.coerce.number().min(0).max(100).optional(),
    datePreset: datePresetSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .superRefine(checkDateRange);

export const examReportFilterSchema = z
  .object({
    academicYearId: positiveIntIdSchema.optional(),
    branchId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    subjectId: positiveIntIdSchema.optional(),
    examId: positiveIntIdSchema.optional(),
    examTypeId: positiveIntIdSchema.optional(),
    studentId: positiveIntIdSchema.optional(),
    datePreset: datePresetSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .superRefine(checkDateRange);

export const academicReportFilterSchema = z
  .object({
    academicYearId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    subjectId: positiveIntIdSchema.optional(),
    studentId: positiveIntIdSchema.optional(),
    enrollmentId: positiveIntIdSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine(checkDateRange);

export const teacherReportFilterSchema = z
  .object({
    academicYearId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    subjectId: positiveIntIdSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine(checkDateRange);

export const dashboardQuerySchema = z.object({
  academicYearId: positiveIntIdSchema.optional(),
  teacherId: positiveIntIdSchema.optional(),
  studentId: positiveIntIdSchema.optional(),
});

export const savedReportCreateSchema = z.object({
  reportKey: reportKeySchema,
  name: z.string().trim().min(2).max(120),
  filters: z.record(z.unknown()).default({}),
});

export const savedReportUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    reportKey: reportKeySchema.optional(),
    filters: z.record(z.unknown()).optional(),
  })
  .refine(
    (d) => d.name !== undefined || d.reportKey !== undefined || d.filters !== undefined,
    { message: 'Provide at least one field to update' },
  );

export const createExportRequestSchema = z.object({
  reportKey: reportKeySchema,
  format: exportFormatSchema,
  filters: z.record(z.unknown()).default({}),
});

export const listExportsQuerySchema = paginationQuerySchema.extend({
  reportKey: reportKeySchema.optional(),
  format: exportFormatSchema.optional(),
  status: z.enum(['pending', 'ready', 'failed']).optional(),
});
