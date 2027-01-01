import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();
const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Date must be valid');
const isoTimestampSchema = z.string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Must be a valid ISO-8601 timestamp')
  .transform((value) => new Date(value).toISOString());
const positiveIntSchema = z.number().int().positive();
const timeRangeQueryShape = {
  from: isoTimestampSchema.optional(),
  to: isoTimestampSchema.optional(),
};

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// 1. Batch creation
export const listBatchesQuerySchema = paginationQuerySchema.extend({
  branchId: positiveIntIdSchema.optional(),
  academicYearId: positiveIntIdSchema.optional(),
  courseId: positiveIntIdSchema.optional(),
  status: z.enum(['active', 'archived']).optional(),
  onlyWithSeats: z.enum(['true', 'false', '1', '0']).transform((value) => value === 'true' || value === '1').optional(),
});

export const createBatchSchema = z.object({
  branchId: positiveIntIdSchema,
  academicYearId: positiveIntIdSchema,
  courseId: positiveIntIdSchema,
  name: z.string().trim().min(2).max(120),
  capacity: positiveIntSchema,
});

export const updateBatchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    capacity: positiveIntSchema.optional(),
    status: z.enum(['active', 'archived']).optional(),
  })
  .refine((value) => value.name !== undefined || value.capacity !== undefined || value.status !== undefined, {
    message: 'Provide at least one batch field to update',
  });

// 2. Class management (course master records)
export const listCoursesQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
});

export const createCourseSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(40),
});

export const updateCourseSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    code: z.string().trim().min(2).max(40).optional(),
  })
  .refine((value) => value.name !== undefined || value.code !== undefined, {
    message: 'Provide a course name or code to update',
  });

// 3. Subject management
export const listSubjectsQuerySchema = paginationQuerySchema.extend({
  courseId: positiveIntIdSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export const createSubjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(40),
});

export const updateSubjectSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    code: z.string().trim().min(2).max(40).optional(),
  })
  .refine((value) => value.name !== undefined || value.code !== undefined, {
    message: 'Provide a subject name or code to update',
  });

// 4. Classroom management
export const listRoomsQuerySchema = paginationQuerySchema.extend({
  branchId: positiveIntIdSchema.optional(),
});

export const createRoomSchema = z.object({
  branchId: positiveIntIdSchema,
  name: z.string().trim().min(1).max(80),
  capacity: positiveIntSchema,
});

export const updateRoomSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    capacity: positiveIntSchema.optional(),
  })
  .refine((value) => value.name !== undefined || value.capacity !== undefined, {
    message: 'Provide a room name or capacity to update',
  });

// 5. Room number allocation
export const listRoomAllocationsQuerySchema = paginationQuerySchema
  .extend(timeRangeQueryShape)
  .refine(
    (value) => value.from === undefined || value.to === undefined || Date.parse(value.from) < Date.parse(value.to),
    {
      message: 'to must be later than from',
      path: ['to'],
    },
  );
export const allocateRoomSchema = z.object({
  lectureId: positiveIntIdSchema,
});

// 6. Seating capacity is expressed on batch/room payloads and validated on updates.

// 7. Student allocation
export const listBatchStudentsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'completed', 'transferred', 'withdrawn']).optional(),
  search: z.string().trim().max(120).optional(),
});

export const allocateStudentSchema = z.object({
  studentId: positiveIntIdSchema,
  startDate: dateSchema.optional(),
});

export const transferStudentSchema = z.object({
  newBatchId: positiveIntIdSchema,
  effectiveDate: dateSchema.optional(),
  reason: z.string().trim().min(3).max(500),
});

// 8. Academic year management
export const listAcademicYearsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'closed', 'upcoming']).optional(),
});

export const createAcademicYearSchema = z.object({
  name: z.string().trim().min(4).max(40),
  startDate: dateSchema,
  endDate: dateSchema,
  status: z.enum(['active', 'closed', 'upcoming']).default('upcoming'),
}).refine((value) => value.endDate > value.startDate, {
  message: 'endDate must be later than startDate',
  path: ['endDate'],
});

export const updateAcademicYearSchema = z
  .object({
    name: z.string().trim().min(4).max(40).optional(),
    startDate: dateSchema.optional(),
    endDate: dateSchema.optional(),
    status: z.enum(['active', 'closed', 'upcoming']).optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.startDate !== undefined ||
      value.endDate !== undefined ||
      value.status !== undefined,
    'Provide at least one academic year field to update',
  );
