import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();
const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Date must be valid');
const timeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:MM format');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// 1. Teacher profiles
export const listTeachersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'inactive', 'pending']).optional(),
});

export const createTeacherSchema = z.object({
  userId: positiveIntIdSchema,
  employeeCode: z.string().trim().min(2).max(60),
});

export const updateTeacherSchema = z.object({
  employeeCode: z.string().trim().min(2).max(60),
});

// 2. Staff information
export const listStaffProfilesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'inactive']).optional(),
  search: z.string().trim().max(120).optional(),
});

export const createStaffProfileSchema = z.object({
  userId: positiveIntIdSchema,
  employeeCode: z.string().trim().min(2).max(60),
  designation: z.string().trim().min(2).max(100),
  joinedOn: dateSchema.nullable().optional(),
});

export const updateStaffProfileSchema = z
  .object({
    employeeCode: z.string().trim().min(2).max(60).optional(),
    designation: z.string().trim().min(2).max(100).optional(),
    joinedOn: dateSchema.nullable().optional(),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .refine(
    (value) =>
      value.employeeCode !== undefined ||
      value.designation !== undefined ||
      value.joinedOn !== undefined ||
      value.status !== undefined,
    'Provide at least one staff field to update',
  );

// 3. Subject assignments and 4. batch assignments
export const assignSubjectSchema = z.object({
  batchSubjectId: positiveIntIdSchema,
});

export const assignBatchSchema = z.object({
  batchId: positiveIntIdSchema,
  subjectIds: z.array(positiveIntIdSchema).min(1).max(50),
}).superRefine((value, context) => {
  if (new Set(value.subjectIds).size !== value.subjectIds.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['subjectIds'],
      message: 'Subject IDs must be unique',
    });
  }
});

// 5. Leave management
export const listLeavesQuerySchema = paginationQuerySchema.extend({
  teacherId: positiveIntIdSchema.optional(),
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  fromDate: dateSchema.optional(),
  toDate: dateSchema.optional(),
});

export const createLeaveSchema = z.object({
  teacherId: positiveIntIdSchema.optional(),
  startDate: dateSchema,
  endDate: dateSchema,
}).refine((value) => value.endDate >= value.startDate, {
  message: 'endDate must be on or after startDate',
  path: ['endDate'],
});

export const decideLeaveSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
});

// 6. Teacher availability
export const createAvailabilitySchema = z.object({
  weekday: z.number().int().min(1).max(7),
  startTime: timeSchema,
  endTime: timeSchema,
}).refine((value) => value.endTime > value.startTime, {
  message: 'endTime must be later than startTime',
  path: ['endTime'],
});

export const scheduleCheckQuerySchema = z.object({
  date: dateSchema,
  startTime: timeSchema,
  endTime: timeSchema,
}).refine((value) => value.endTime > value.startTime, {
  message: 'endTime must be later than startTime',
  path: ['endTime'],
});

// 7. Staff access permissions
export const updateUserAccessSchema = z.object({
  status: z.enum(['active', 'inactive', 'pending']),
});

export const updateTeacherPermissionSchema = z.object({
  code: z.string().trim().min(2).max(100),
});
