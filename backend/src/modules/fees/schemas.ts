import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();
const safePaiseSchema = z.number().int().safe().min(0);
const positivePaiseSchema = z.number().int().safe().positive();
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Date must be valid');
const isoTimestampSchema = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Must be a valid ISO-8601 timestamp');
const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((value) => value === true || value === 'true' || value === '1');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// 1. Fee structures: filter shared fee templates by course/year.
export const listStructuresQuerySchema = paginationQuerySchema.extend({
  courseId: positiveIntIdSchema.optional(),
  academicYearId: positiveIntIdSchema.optional(),
});

export const createStructureSchema = z.object({
  courseId: positiveIntIdSchema,
  academicYearId: positiveIntIdSchema,
  name: z.string().trim().min(2).max(120),
  basePaise: safePaiseSchema,
});

export const updateStructureSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    basePaise: safePaiseSchema.optional(),
  })
  .refine((value) => value.name !== undefined || value.basePaise !== undefined, 'Provide a name or basePaise to update');

// 2. Fee plans: assign a template and immutable price snapshot to an enrollment.
export const listPlansQuerySchema = paginationQuerySchema.extend({
  studentId: positiveIntIdSchema.optional(),
  enrollmentId: positiveIntIdSchema.optional(),
  status: z.enum(['active', 'cancelled']).optional(),
});

export const assignPlanSchema = z.object({
  enrollmentId: positiveIntIdSchema,
  feeStructureId: positiveIntIdSchema,
  basePaise: safePaiseSchema.optional(),
});

// 3. Instalments: one complete schedule for an assigned student fee plan.
export const createInstallmentsSchema = z.object({
  installments: z.array(
    z.object({
      sequence: z.number().int().positive(),
      dueDate: dateSchema,
      amountPaise: positivePaiseSchema,
    }),
  ).min(1).max(60),
}).superRefine((value, context) => {
  const sequences = new Set<number>();
  for (const [index, installment] of value.installments.entries()) {
    if (sequences.has(installment.sequence)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['installments', index, 'sequence'],
        message: 'Installment sequence numbers must be unique',
      });
    }
    sequences.add(installment.sequence);
  }
});

// 4. Discounts: positive fixed or percentage concessions with a recorded approval reason.
export const createDiscountSchema = z
  .object({
    discountType: z.enum(['fixed', 'percentage']).default('fixed'),
    amountPaise: positivePaiseSchema.optional(),
    percent: z.number().finite().positive().max(100).optional(),
    reason: z.string().trim().min(3).max(500),
  })
  .superRefine((value, ctx) => {
    if (value.discountType === 'fixed') {
      if (value.amountPaise === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['amountPaise'],
          message: 'amountPaise is required for fixed discounts',
        });
      }
      if (value.percent !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['percent'],
          message: 'Do not pass percent for fixed discounts',
        });
      }
    } else {
      if (value.percent === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['percent'],
          message: 'percent is required for percentage discounts',
        });
      }
      if (value.amountPaise !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['amountPaise'],
          message: 'Do not pass amountPaise for percentage discounts',
        });
      }
    }
  });

// 5. Payment collection: manual methods only; gateway confirmation is external.
export const collectPaymentSchema = z.object({
  studentFeePlanId: positiveIntIdSchema,
  amountPaise: positivePaiseSchema,
  method: z.enum(['cash', 'upi', 'bank', 'cheque']),
  externalPaymentId: z.string().trim().min(1).max(200).nullable().optional(),
  receivedAt: isoTimestampSchema.optional(),
  allocations: z.array(
    z.object({
      installmentId: positiveIntIdSchema,
      amountPaise: positivePaiseSchema,
    }),
  ).max(60).default([]),
}).superRefine((value, context) => {
  const installmentIds = new Set<number>();
  let allocatedPaise = 0;
  for (const [index, allocation] of value.allocations.entries()) {
    if (installmentIds.has(allocation.installmentId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['allocations', index, 'installmentId'],
        message: 'Each installment may appear only once per payment',
      });
    }
    installmentIds.add(allocation.installmentId);
    allocatedPaise += allocation.amountPaise;
  }
  if (!Number.isSafeInteger(allocatedPaise) || allocatedPaise > value.amountPaise) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['allocations'],
      message: 'Allocated amount must be a safe integer and cannot exceed the payment amount',
    });
  }
});

export const listPaymentsQuerySchema = paginationQuerySchema.extend({
  studentId: positiveIntIdSchema.optional(),
  studentFeePlanId: positiveIntIdSchema.optional(),
  status: z.enum(['pending', 'confirmed', 'failed']).optional(),
  method: z.enum(['cash', 'upi', 'bank', 'cheque', 'razorpay']).optional(),
  fromDate: dateSchema.optional(),
  toDate: dateSchema.optional(),
});

// 8. Outstanding dues: optionally filter by student, enrollment, or overdue state.
export const listOutstandingQuerySchema = paginationQuerySchema.extend({
  studentId: positiveIntIdSchema.optional(),
  enrollmentId: positiveIntIdSchema.optional(),
  overdueOnly: booleanQuerySchema.optional(),
});

// 9. Fee recovery: create/update staff follow-ups without changing payment records.
export const listFollowupsQuerySchema = paginationQuerySchema.extend({
  studentId: positiveIntIdSchema.optional(),
  studentFeePlanId: positiveIntIdSchema.optional(),
  status: z.enum(['open', 'resolved', 'paused']).optional(),
});

export const createFollowupSchema = z.object({
  studentFeePlanId: positiveIntIdSchema,
  promisedDate: dateSchema.nullable().optional(),
  remarks: z.string().trim().max(1000).nullable().optional(),
});

export const updateFollowupSchema = z
  .object({
    promisedDate: dateSchema.nullable().optional(),
    remarks: z.string().trim().max(1000).nullable().optional(),
    status: z.enum(['open', 'resolved', 'paused']).optional(),
  })
  .refine(
    (value) => value.promisedDate !== undefined || value.remarks !== undefined || value.status !== undefined,
    'Provide at least one follow-up field to update',
  );

// 10. Payment reminders: schedule an event; delivery is owned by communication workers.
export const listRemindersQuerySchema = paginationQuerySchema.extend({
  studentId: positiveIntIdSchema.optional(),
  status: z.enum(['pending', 'cancelled', 'processed', 'failed', 'suppressed']).optional(),
});

export const createReminderSchema = z.object({
  installmentId: positiveIntIdSchema,
  dueAt: isoTimestampSchema,
});

export const listOverdueInstallmentsQuerySchema = paginationQuerySchema.extend({
  studentId: positiveIntIdSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
});

export const createRefundSchema = z.object({
  allocationId: positiveIntIdSchema,
  amountPaise: positivePaiseSchema,
  reason: z.string().trim().min(3).max(500),
  externalRefundId: z.string().trim().min(1).max(200).nullable().optional(),
  refundedAt: isoTimestampSchema.optional(),
});

export const correctPaymentSchema = z
  .object({
    method: z.enum(['cash', 'upi', 'bank', 'cheque']).optional(),
    externalPaymentId: z.string().trim().min(1).max(200).nullable().optional(),
    reason: z.string().trim().min(3).max(500),
  })
  .refine(
    (v) => v.method !== undefined || v.externalPaymentId !== undefined,
    'Provide method or externalPaymentId to correct',
  );
