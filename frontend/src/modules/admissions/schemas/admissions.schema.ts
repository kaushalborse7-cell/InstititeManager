import { z } from 'zod';

const optionalInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().int().positive('Must be a positive integer').optional(),
);

const requiredInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? NaN : Number(v)),
  z.number({ invalid_type_error: 'Required positive integer' }).int().positive('Must be a positive integer'),
);

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

const isoSchema = z
  .string()
  .min(1, 'Date and time is required')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Must be a valid ISO timestamp');

// Meta
export const admissionsMetaSchema = z
  .object({
    total: z.number().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
    totalPages: z.number().optional(),
  })
  .passthrough();

// 1. Enquiries
export const enquiryFormSchema = z.object({
  name: z.string().trim().min(2, 'Applicant name must be at least 2 characters').max(150),
  courseId: requiredInt,
  branchId: optionalInt,
  source: z.string().trim().min(2, 'Source is required').max(80).default('walk-in'),
  status: z.enum(['new', 'contacted', 'demo']).default('new'),
});

export const updateEnquiryFormSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  courseId: optionalInt,
  branchId: optionalInt,
  source: z.string().trim().min(2).max(80).optional(),
  status: z.enum(['new', 'contacted', 'demo', 'converted', 'closed']).optional(),
  reason: z.string().trim().max(500).optional(),
});

// 2. Follow-ups
export const followupFormSchema = z.object({
  enquiryId: requiredInt,
  ownerId: optionalInt,
  dueAt: isoSchema,
  status: z.enum(['pending', 'completed', 'cancelled']).default('pending'),
  remarks: z.string().trim().max(1000).optional(),
});

export const updateFollowupFormSchema = z.object({
  dueAt: isoSchema.optional(),
  status: z.enum(['pending', 'completed', 'cancelled']).optional(),
  remarks: z.string().trim().max(1000).nullable().optional(),
});

// 3. Demos
export const demoFormSchema = z.object({
  enquiryId: requiredInt,
  batchId: requiredInt,
  scheduledAt: isoSchema,
  status: z.enum(['scheduled', 'attended']).default('scheduled'),
  promoteEnquiryToDemo: z.boolean().default(true),
});

export const updateDemoFormSchema = z.object({
  batchId: optionalInt,
  scheduledAt: isoSchema.optional(),
  status: z.enum(['scheduled', 'attended', 'missed', 'cancelled']).optional(),
});

// 4. Guardians & Registration
export const guardianFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Guardian name is required').max(150),
    email: z
      .string()
      .trim()
      .email('Invalid email')
      .max(200)
      .optional()
      .or(z.literal('')),
    phone: z.string().trim().min(7, 'Min 7 digits').max(20).optional().or(z.literal('')),
    relationship: z.string().trim().min(2, 'Relationship is required').max(50).default('parent'),
    isPrimary: z.boolean().default(false),
    whatsappOptIn: z.boolean().default(false),
    verifiedAt: z.string().trim().optional().or(z.literal('')),
  })
  .refine(
    (g) => !g.whatsappOptIn || (Boolean(g.phone) && Boolean(g.verifiedAt)),
    {
      message: 'WhatsApp opt-in requires both phone number and verification timestamp',
      path: ['whatsappOptIn'],
    },
  );

export const registrationFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Student full name is required').max(150),
  email: z.string().trim().email('Invalid email').max(200).optional().or(z.literal('')),
  phone: z.string().trim().min(7).max(20).optional().or(z.literal('')),
  school: z.string().trim().max(200).optional().or(z.literal('')),
  board: z.string().trim().max(80).optional().or(z.literal('')),
  admissionNumber: z.string().trim().min(3).max(60).optional().or(z.literal('')),
  guardianName: z.string().trim().max(150).optional().or(z.literal('')),
  guardianPhone: z.string().trim().max(20).optional().or(z.literal('')),
  guardianRelationship: z.string().trim().max(50).optional().or(z.literal('')),
  guardianWhatsappOptIn: z.boolean().default(false),
  guardianVerifiedAt: z.string().trim().optional().or(z.literal('')),
}).superRefine((v, ctx) => {
  if (v.guardianWhatsappOptIn && (!v.guardianPhone || !v.guardianVerifiedAt)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'WhatsApp opt-in requires guardian phone and verification timestamp',
      path: ['guardianWhatsappOptIn'],
    });
  }
});

// 5. Admission Forms (mutually exclusive modes)
export const admissionFormCreateSchema = z
  .object({
    mode: z.enum(['existing_batch', 'existing_enrollment', 'inline_registration']).default('existing_batch'),
    studentId: optionalInt,
    enrollmentId: optionalInt,
    batchId: optionalInt,
    startDate: dateSchema.optional().or(z.literal('')),
    enquiryId: optionalInt,
    fullName: z.string().trim().max(150).optional().or(z.literal('')),
    email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
    phone: z.string().trim().max(20).optional().or(z.literal('')),
    school: z.string().trim().max(200).optional().or(z.literal('')),
    board: z.string().trim().max(80).optional().or(z.literal('')),
    documentType: z.string().trim().max(100).optional().or(z.literal('')),
    objectKey: z.string().trim().max(500).optional().or(z.literal('')),
    note: z.string().trim().max(500).optional().or(z.literal('')),
  })
  .superRefine((d, ctx) => {
    if (d.mode === 'existing_batch') {
      if (!d.studentId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Student ID is required', path: ['studentId'] });
      }
      if (!d.batchId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Batch ID is required', path: ['batchId'] });
      }
    } else if (d.mode === 'existing_enrollment') {
      if (!d.studentId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Student ID is required', path: ['studentId'] });
      }
      if (!d.enrollmentId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enrollment ID is required', path: ['enrollmentId'] });
      }
    } else if (d.mode === 'inline_registration') {
      if (!d.fullName || d.fullName.trim().length < 2) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Student full name is required', path: ['fullName'] });
      }
      if (!d.batchId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Batch ID is required', path: ['batchId'] });
      }
    }
    if ((d.documentType && !d.objectKey) || (!d.documentType && d.objectKey)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide both document type and object key',
        path: ['objectKey'],
      });
    }
  });

export const confirmAdmissionFormSchema = z.object({
  decision: z.enum(['approved', 'rejected']).default('approved'),
  reason: z.string().trim().max(500).optional().or(z.literal('')),
  activateLogin: z.boolean().default(true),
  requireDocuments: z.boolean().default(false),
  feePlanId: optionalInt,
});

export const cancelAdmissionFormSchema = z.object({
  reason: z.string().trim().min(3, 'Cancellation reason must be at least 3 characters').max(500),
});

// 6. Documents
export const documentFormSchema = z.object({
  studentId: requiredInt,
  documentType: z.string().trim().min(2, 'Document type is required').max(100),
  objectKey: z.string().trim().min(2, 'Object key / file path is required').max(500),
});

export const verifyDocumentFormSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reason: z.string().trim().max(500).optional().or(z.literal('')),
});

// 7. Batch Allocation & Transfer
export const allocateBatchFormSchema = z.object({
  studentId: requiredInt,
  batchId: requiredInt,
  startDate: dateSchema.optional().or(z.literal('')),
  note: z.string().trim().max(500).optional().or(z.literal('')),
});

export const transferBatchFormSchema = z.object({
  newBatchId: requiredInt,
  effectiveDate: dateSchema.optional().or(z.literal('')),
  reason: z.string().trim().min(3, 'Transfer reason is required').max(500),
});

export const updateEnrollmentStatusFormSchema = z.object({
  status: z.enum(['active', 'completed', 'withdrawn']),
  endDate: dateSchema.optional().or(z.literal('')),
  reason: z.string().trim().max(500).optional().or(z.literal('')),
});
