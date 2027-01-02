import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');
const positiveInt = z.coerce.number().int().positive('Enter a positive integer');

export const studentListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'inactive', 'graduated']).optional(),
  loginStatus: z.enum(['active', 'inactive', 'pending']).optional(),
  batchId: positiveInt.optional(),
  academicYearId: positiveInt.optional(),
  sortBy: z.enum(['id', 'name', 'admissionNumber', 'status']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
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
    { message: 'Provide at least one profile field to update' },
  );

export const updateStudentLoginSchema = z.object({
  status: z.enum(['active', 'inactive', 'pending']),
  reason: z.string().trim().max(500).optional(),
});

export const updateStudentStatusSchema = z.object({
  status: z.enum(['active', 'inactive', 'graduated']),
  reason: z.string().trim().max(500).optional(),
});

export const guardianSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    email: z.union([z.string().trim().email().max(200), z.literal('')]).optional(),
    phone: z.string().trim().min(7).max(20).optional().or(z.literal('')),
    relationship: z.string().trim().min(2).max(50),
    isPrimary: z.boolean(),
    whatsappOptIn: z.boolean(),
    verifiedAt: z.string().optional().or(z.literal('')),
  })
  .refine(
    (guardian) =>
      !guardian.whatsappOptIn ||
      (Boolean(guardian.phone?.trim()) &&
        Boolean(guardian.verifiedAt) &&
        !Number.isNaN(Date.parse(guardian.verifiedAt ?? ''))),
    {
      message: 'WhatsApp opt-in requires a phone and valid verification timestamp',
      path: ['whatsappOptIn'],
    },
  );

export const studentDocumentSchema = z.object({
  documentType: z.string().trim().min(2).max(100),
  objectKey: z.string().trim().min(2).max(500),
});

export const assignBatchSchema = z.object({
  batchId: positiveInt,
  startDate: dateSchema.optional().or(z.literal('')),
  reason: z.string().trim().max(500).optional(),
});

export const transferBatchSchema = z.object({
  newBatchId: positiveInt,
  effectiveDate: dateSchema.optional().or(z.literal('')),
  reason: z.string().trim().min(3).max(500),
});

export const withdrawStudentSchema = z.object({
  endDate: dateSchema.optional().or(z.literal('')),
  reason: z.string().trim().min(3).max(500),
  deactivateLogin: z.boolean(),
});

export const deleteDocumentSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
