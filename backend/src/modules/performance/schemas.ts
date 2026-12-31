import { z } from 'zod';

// ---------------------------------------------------------------------------
// Module 10 — Performance Analysis Validation Schemas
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

function validateDateRange(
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

const baseFilterShape = {
  enrollmentId: positiveIntIdSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
  subjectId: positiveIntIdSchema.optional(),
  examId: positiveIntIdSchema.optional(),
  examTypeId: positiveIntIdSchema.optional(),
  academicYearId: positiveIntIdSchema.optional(),
  dateFrom: isoCalendarDateSchema.optional(),
  dateTo: isoCalendarDateSchema.optional(),
};

export const performanceFilterQuerySchema = z
  .object(baseFilterShape)
  .superRefine(validateDateRange);

export const listStudentsPerformanceQuerySchema = paginationQuerySchema
  .extend({
    studentId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    academicYearId: positiveIntIdSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z
      .enum(['name', 'admissionNumber', 'examPercent', 'attendancePercent', 'homeworkRate'])
      .default('name'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .superRefine(validateDateRange);

export const listBatchesPerformanceQuerySchema = paginationQuerySchema
  .extend({
    academicYearId: positiveIntIdSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z
      .enum(['name', 'studentCount', 'examPercent', 'attendancePercent', 'passPercent'])
      .default('name'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .superRefine(validateDateRange);

export const comparisonQuerySchema = z
  .object({
    ...baseFilterShape,
    compareExamId: positiveIntIdSchema.optional(),
  })
  .superRefine((data, ctx) => {
    validateDateRange(data, ctx);
    if (data.examId && data.compareExamId && data.examId === data.compareExamId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'examId and compareExamId must be different examinations',
        path: ['compareExamId'],
      });
    }
    if (data.compareExamId && !data.examId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'examId is required when compareExamId is provided',
        path: ['examId'],
      });
    }
  });

export const attendanceTrendsQuerySchema = z
  .object({
    enrollmentId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    subjectId: positiveIntIdSchema.optional(),
    academicYearId: positiveIntIdSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    period: z.enum(['daily', 'weekly', 'monthly']).default('monthly'),
    attendanceMode: z.enum(['lecture', 'daily', 'separate']).default('separate'),
  })
  .superRefine(validateDateRange);

export const historyQuerySchema = paginationQuerySchema
  .extend({
    ...baseFilterShape,
    entryType: z.enum(['all', 'examination', 'attendance', 'homework']).default('all'),
    period: z.enum(['daily', 'weekly', 'monthly']).default('monthly'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .superRefine(validateDateRange);

export const batchStudentsQuerySchema = paginationQuerySchema
  .extend({
    subjectId: positiveIntIdSchema.optional(),
    examId: positiveIntIdSchema.optional(),
    examTypeId: positiveIntIdSchema.optional(),
    academicYearId: positiveIntIdSchema.optional(),
    dateFrom: isoCalendarDateSchema.optional(),
    dateTo: isoCalendarDateSchema.optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z
      .enum([
        'rank',
        'name',
        'admissionNumber',
        'weightedPercent',
        'arithmeticMeanPercent',
        'attendancePercent',
        'homeworkRate',
      ])
      .default('rank'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .superRefine(validateDateRange);
