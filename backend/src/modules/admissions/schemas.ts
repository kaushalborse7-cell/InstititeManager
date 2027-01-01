import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();

const isoTimestampSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid ISO-8601 timestamp');

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((val) => val === true || val === 'true' || val === '1');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------------------------------------------------------------------------
// 1. Admission Enquiries
// ---------------------------------------------------------------------------

export const enquiryStatusSchema = z.enum(['new', 'contacted', 'demo', 'converted', 'closed']);

export const listEnquiriesQuerySchema = paginationQuerySchema.extend({
  courseId: positiveIntIdSchema.optional(),
  branchId: positiveIntIdSchema.optional(),
  status: enquiryStatusSchema.optional(),
  source: z.string().trim().min(1).max(100).optional(),
  search: z.string().trim().max(120).optional(),
  fromDate: dateStringSchema.optional(),
  toDate: dateStringSchema.optional(),
});

export const createEnquirySchema = z.object({
  name: z.string().trim().min(2).max(150),
  courseId: positiveIntIdSchema,
  branchId: positiveIntIdSchema.optional(),
  source: z.string().trim().min(2).max(80).default('walk-in'),
  status: z.enum(['new', 'contacted', 'demo']).default('new'),
});

export const updateEnquirySchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    courseId: positiveIntIdSchema.optional(),
    branchId: positiveIntIdSchema.optional(),
    source: z.string().trim().min(2).max(80).optional(),
    status: enquiryStatusSchema.optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .refine(
    (d) =>
      d.name !== undefined ||
      d.courseId !== undefined ||
      d.branchId !== undefined ||
      d.source !== undefined ||
      d.status !== undefined,
    'Provide at least one field to update',
  );

// ---------------------------------------------------------------------------
// 2. Enquiry Follow-ups
// ---------------------------------------------------------------------------

export const followupStatusSchema = z.enum(['pending', 'completed', 'cancelled']);

export const listFollowupsQuerySchema = paginationQuerySchema.extend({
  enquiryId: positiveIntIdSchema.optional(),
  ownerId: positiveIntIdSchema.optional(),
  status: followupStatusSchema.optional(),
  overdueOnly: booleanQuerySchema.optional(),
});

export const createFollowupSchema = z.object({
  ownerId: positiveIntIdSchema.optional(),
  dueAt: isoTimestampSchema,
  status: followupStatusSchema.default('pending'),
  remarks: z.string().trim().max(1000).optional(),
});

export const updateFollowupSchema = z
  .object({
    ownerId: positiveIntIdSchema.optional(),
    dueAt: isoTimestampSchema.optional(),
    status: followupStatusSchema.optional(),
    remarks: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      d.ownerId !== undefined ||
      d.dueAt !== undefined ||
      d.status !== undefined ||
      d.remarks !== undefined,
    'Provide at least one field to update',
  );

// ---------------------------------------------------------------------------
// 3. Demo Lecture Booking
// ---------------------------------------------------------------------------

export const demoStatusSchema = z.enum(['scheduled', 'attended', 'missed', 'cancelled']);

export const listDemosQuerySchema = paginationQuerySchema.extend({
  enquiryId: positiveIntIdSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
  status: demoStatusSchema.optional(),
  fromDate: dateStringSchema.optional(),
  toDate: dateStringSchema.optional(),
});

export const createDemoSchema = z.object({
  enquiryId: positiveIntIdSchema,
  batchId: positiveIntIdSchema,
  scheduledAt: isoTimestampSchema,
  status: z.enum(['scheduled', 'attended']).default('scheduled'),
  promoteEnquiryToDemo: z.boolean().default(true),
});

export const updateDemoSchema = z
  .object({
    batchId: positiveIntIdSchema.optional(),
    scheduledAt: isoTimestampSchema.optional(),
    status: demoStatusSchema.optional(),
  })
  .refine(
    (d) => d.batchId !== undefined || d.scheduledAt !== undefined || d.status !== undefined,
    'Provide at least one field to update',
  );

// ---------------------------------------------------------------------------
// 4. Student Registration & Guardians
// ---------------------------------------------------------------------------

export const guardianInputSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    email: z.string().trim().email().max(200).nullable().optional(),
    phone: z.string().trim().min(7).max(20).nullable().optional(),
    relationship: z.string().trim().min(2).max(50).default('parent'),
    isPrimary: z.boolean().default(false),
    whatsappOptIn: z.boolean().default(false),
    verifiedAt: isoTimestampSchema.nullable().optional(),
  })
  .refine(
    (g) => !g.whatsappOptIn || (Boolean(g.phone) && Boolean(g.verifiedAt)),
    {
      message: 'whatsappOptIn requires both phone and verifiedAt',
      path: ['whatsappOptIn'],
    },
  );

export const updateGuardianSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    email: z.string().trim().email().max(200).nullable().optional(),
    phone: z.string().trim().min(7).max(20).nullable().optional(),
    relationship: z.string().trim().min(2).max(50).optional(),
    isPrimary: z.boolean().optional(),
    whatsappOptIn: z.boolean().optional(),
    verifiedAt: isoTimestampSchema.nullable().optional(),
  })
  .refine(
    (g) =>
      g.name !== undefined ||
      g.email !== undefined ||
      g.phone !== undefined ||
      g.relationship !== undefined ||
      g.isPrimary !== undefined ||
      g.whatsappOptIn !== undefined ||
      g.verifiedAt !== undefined,
    'Provide at least one field to update',
  );

export const listRegistrationsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  studentStatus: z.enum(['active', 'inactive', 'graduated']).optional(),
  userStatus: z.enum(['active', 'inactive', 'pending']).optional(),
  batchId: positiveIntIdSchema.optional(),
});

export const createRegistrationSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(200).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  profileImageUrl: z.string().url().max(1000).optional(),
  firebaseUid: z.string().trim().min(3).max(200).optional(),
  admissionNumber: z.string().trim().min(3).max(60).optional(),
  school: z.string().trim().max(200).optional(),
  board: z.string().trim().max(80).optional(),
  guardians: z.array(guardianInputSchema).max(5).optional(),
});

export const updateRegistrationSchema = z
  .object({
    fullName: z.string().trim().min(2).max(150).optional(),
    email: z.string().trim().email().max(200).nullable().optional(),
    phone: z.string().trim().min(7).max(20).nullable().optional(),
    profileImageUrl: z.string().url().max(1000).nullable().optional(),
    school: z.string().trim().max(200).nullable().optional(),
    board: z.string().trim().max(80).nullable().optional(),
    studentStatus: z.enum(['active', 'inactive', 'graduated']).optional(),
  })
  .refine(
    (d) =>
      d.fullName !== undefined ||
      d.email !== undefined ||
      d.phone !== undefined ||
      d.profileImageUrl !== undefined ||
      d.school !== undefined ||
      d.board !== undefined ||
      d.studentStatus !== undefined,
    'Provide at least one field to update',
  );

// ---------------------------------------------------------------------------
// 5. Admission Forms
// ---------------------------------------------------------------------------

export const admissionStatusSchema = z.enum(['pending', 'approved', 'rejected']);

export const listAdmissionFormsQuerySchema = paginationQuerySchema.extend({
  status: admissionStatusSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
  courseId: positiveIntIdSchema.optional(),
  branchId: positiveIntIdSchema.optional(),
  studentId: positiveIntIdSchema.optional(),
  enquiryId: positiveIntIdSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export const createAdmissionFormSchema = z
  .object({
    // Option A: existing student
    studentId: positiveIntIdSchema.optional(),
    // Option B: inline registration when creating a full admission form in one step
    registration: createRegistrationSchema.optional(),
    // Batch allocation: either existing enrollmentId OR batchId (+ optional startDate)
    enrollmentId: positiveIntIdSchema.optional(),
    batchId: positiveIntIdSchema.optional(),
    startDate: dateStringSchema.optional(),
    // Optional link to enquiry
    enquiryId: positiveIntIdSchema.optional(),
    // Optional initial document references
    documents: z
      .array(
        z.object({
          documentType: z.string().trim().min(2).max(100),
          objectKey: z.string().trim().min(2).max(500),
        }),
      )
      .max(20)
      .optional(),
    note: z.string().trim().max(500).optional(),
  })
  .refine((d) => Boolean(d.studentId) !== Boolean(d.registration), {
    message: 'Provide either studentId or registration (not both)',
    path: ['studentId'],
  })
  .refine((d) => Boolean(d.enrollmentId) !== Boolean(d.batchId), {
    message: 'Provide either enrollmentId or batchId (not both)',
    path: ['batchId'],
  });

export const updateAdmissionFormSchema = z
  .object({
    enquiryId: positiveIntIdSchema.nullable().optional(),
    studentName: z.string().trim().min(2).max(150).optional(),
    school: z.string().trim().max(200).nullable().optional(),
    board: z.string().trim().max(80).nullable().optional(),
    note: z.string().trim().max(500).optional(),
  })
  .refine(
    (d) =>
      d.enquiryId !== undefined ||
      d.studentName !== undefined ||
      d.school !== undefined ||
      d.board !== undefined ||
      d.note !== undefined,
    'Provide at least one field to update',
  );

// ---------------------------------------------------------------------------
// 6. Document Collection
// ---------------------------------------------------------------------------

export const addDocumentSchema = z.object({
  documentType: z.string().trim().min(2).max(100),
  objectKey: z.string().trim().min(2).max(500),
});

export const deleteDocumentSchema = z
  .object({
    reason: z.string().trim().max(500).optional(),
  })
  .optional();

export const verifyDocumentSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reason: z.string().trim().max(500).optional(),
});

// ---------------------------------------------------------------------------
// 7. Batch Allocation & Transfers
// ---------------------------------------------------------------------------

export const listBatchAvailabilityQuerySchema = z.object({
  courseId: positiveIntIdSchema.optional(),
  branchId: positiveIntIdSchema.optional(),
  academicYearId: positiveIntIdSchema.optional(),
  onlyWithSeats: booleanQuerySchema.optional(),
  includeArchived: booleanQuerySchema.optional(),
});

export const enrollmentStatusSchema = z.enum(['active', 'completed', 'transferred', 'withdrawn']);

export const listEnrollmentsQuerySchema = paginationQuerySchema.extend({
  studentId: positiveIntIdSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
  status: enrollmentStatusSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export const createEnrollmentSchema = z.object({
  studentId: positiveIntIdSchema,
  batchId: positiveIntIdSchema,
  startDate: dateStringSchema.optional(),
  note: z.string().trim().max(500).optional(),
});

export const transferEnrollmentSchema = z.object({
  newBatchId: positiveIntIdSchema,
  effectiveDate: dateStringSchema.optional(),
  reason: z.string().trim().min(3).max(500),
});

export const updateEnrollmentStatusSchema = z.object({
  status: z.enum(['active', 'completed', 'withdrawn']),
  endDate: dateStringSchema.optional(),
  reason: z.string().trim().max(500).optional(),
});

// ---------------------------------------------------------------------------
// 8. Admission Confirmation
// ---------------------------------------------------------------------------

export const confirmAdmissionSchema = z.object({
  decision: z.enum(['approved', 'rejected']).default('approved'),
  reason: z.string().trim().max(500).optional(),
  activateLogin: z.boolean().default(true),
  requireDocuments: z.boolean().default(false),
  feePlanId: positiveIntIdSchema.optional(),
});

export const cancelAdmissionSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
