import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();

const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');
const isoTimestampSchema = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Must be a valid ISO-8601 timestamp');
const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((value) => value === true || value === 'true' || value === '1');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const listStudentsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'inactive', 'graduated']).optional(),
  loginStatus: z.enum(['active', 'inactive', 'pending']).optional(),
  batchId: positiveIntIdSchema.optional(),
  academicYearId: positiveIntIdSchema.optional(),
  sortBy: z.enum(['id', 'name', 'admissionNumber', 'status']).default('id'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const updateStudentProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(150).optional(),
    email: z.string().trim().email().max(200).nullable().optional(),
    phone: z.string().trim().min(7).max(20).nullable().optional(),
    profileImageUrl: z.string().url().max(1000).nullable().optional(),
    school: z.string().trim().max(200).nullable().optional(),
    board: z.string().trim().max(80).nullable().optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .refine(
    (value) =>
      value.fullName !== undefined ||
      value.email !== undefined ||
      value.phone !== undefined ||
      value.profileImageUrl !== undefined ||
      value.school !== undefined ||
      value.board !== undefined,
    'Provide at least one profile field to update',
  );

export const updateLoginStatusSchema = z.object({
  status: z.enum(['active', 'inactive', 'pending']),
  reason: z.string().trim().max(500).optional(),
});

export const updateStudentStatusSchema = z.object({
  status: z.enum(['active', 'inactive', 'graduated']),
  reason: z.string().trim().max(500).optional(),
});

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
  .refine((guardian) => !guardian.whatsappOptIn || (Boolean(guardian.phone) && Boolean(guardian.verifiedAt)), {
    message: 'whatsappOptIn requires both phone and verifiedAt',
    path: ['whatsappOptIn'],
  });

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
    (value) =>
      value.name !== undefined ||
      value.email !== undefined ||
      value.phone !== undefined ||
      value.relationship !== undefined ||
      value.isPrimary !== undefined ||
      value.whatsappOptIn !== undefined ||
      value.verifiedAt !== undefined,
    'Provide at least one guardian field to update',
  );

export const addDocumentSchema = z.object({
  documentType: z.string().trim().min(2).max(100),
  objectKey: z.string().trim().min(2).max(500),
});

export const listHistoryQuerySchema = paginationQuerySchema.extend({
  fromDate: dateStringSchema.optional(),
  toDate: dateStringSchema.optional(),
});

export const assignBatchSchema = z.object({
  batchId: positiveIntIdSchema,
  startDate: dateStringSchema.optional(),
  reason: z.string().trim().max(500).optional(),
});

export const transferBatchSchema = z.object({
  newBatchId: positiveIntIdSchema,
  effectiveDate: dateStringSchema.optional(),
  reason: z.string().trim().min(3).max(500),
});

export const withdrawStudentSchema = z.object({
  endDate: dateStringSchema.optional(),
  reason: z.string().trim().min(3).max(500),
  deactivateLogin: z.boolean().default(true),
});
