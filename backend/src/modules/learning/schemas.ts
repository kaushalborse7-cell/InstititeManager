import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();

const isoTimestampSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid ISO-8601 timestamp');

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const attachmentMetaSchema = z.object({
  fileUrl: z.string().url().max(1000).optional(),
  storageKey: z.string().trim().max(255).optional(),
  mimeType: z.string().trim().max(120).optional(),
  fileSizeBytes: z.number().int().min(0).max(500_000_000).optional(),
});

// ---------------------------------------------------------------------------
// 1. Study Materials
// ---------------------------------------------------------------------------
export const materialTypeSchema = z.enum(['notes', 'pdf', 'image', 'video_link', 'external_link']);

export const listMaterialsQuerySchema = paginationQuerySchema.extend({
  courseId: positiveIntIdSchema.optional(),
  subjectId: positiveIntIdSchema.optional(),
  chapterId: positiveIntIdSchema.optional(),
  topicId: positiveIntIdSchema.optional(),
  batchId: positiveIntIdSchema.optional(),
  materialType: materialTypeSchema.optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createMaterialSchema = z.object({
  subjectId: positiveIntIdSchema,
  courseId: positiveIntIdSchema.optional(),
  chapterId: positiveIntIdSchema.optional(),
  topicId: positiveIntIdSchema.optional(),
  materialType: materialTypeSchema.default('notes'),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  fileUrl: z.string().url().max(1000).optional(),
  storageKey: z.string().trim().max(255).optional(),
  externalUrl: z.string().url().max(1000).optional(),
  mimeType: z.string().trim().max(120).optional(),
  fileSizeBytes: z.number().int().min(0).max(500_000_000).optional(),
  batchIds: z.array(positiveIntIdSchema).optional(),
  publishNow: z.boolean().optional(),
});

export const updateMaterialSchema = z.object({
  courseId: positiveIntIdSchema.nullable().optional(),
  chapterId: positiveIntIdSchema.nullable().optional(),
  topicId: positiveIntIdSchema.nullable().optional(),
  materialType: materialTypeSchema.optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  fileUrl: z.string().url().max(1000).nullable().optional(),
  storageKey: z.string().trim().max(255).nullable().optional(),
  externalUrl: z.string().url().max(1000).nullable().optional(),
  mimeType: z.string().trim().max(120).nullable().optional(),
  fileSizeBytes: z.number().int().min(0).max(500_000_000).nullable().optional(),
  batchIds: z.array(positiveIntIdSchema).optional(),
});

export const publishMaterialSchema = z
  .object({
    batchIds: z.array(positiveIntIdSchema).optional(),
  })
  .optional();

// ---------------------------------------------------------------------------
// 2. Homework & Assignments
// ---------------------------------------------------------------------------
export const listAssignmentsQuerySchema = paginationQuerySchema.extend({
  batchId: positiveIntIdSchema.optional(),
  subjectId: positiveIntIdSchema.optional(),
  chapterId: positiveIntIdSchema.optional(),
  topicId: positiveIntIdSchema.optional(),
  status: z.enum(['draft', 'scheduled', 'published', 'closed', 'archived']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createAssignmentSchema = z.object({
  batchSubjectId: positiveIntIdSchema,
  chapterId: positiveIntIdSchema.optional(),
  topicId: positiveIntIdSchema.optional(),
  title: z.string().trim().min(2).max(200),
  instructions: z.string().trim().max(5000).optional(),
  attachments: z.array(attachmentMetaSchema).optional(),
  dueAt: isoTimestampSchema,
  maxMarks: z.number().int().min(1).max(1000).nullable().optional(),
  allowLateSubmission: z.boolean().default(true),
  publishAt: isoTimestampSchema.optional(),
  publishNow: z.boolean().optional(),
});

export const updateAssignmentSchema = z.object({
  chapterId: positiveIntIdSchema.nullable().optional(),
  topicId: positiveIntIdSchema.nullable().optional(),
  title: z.string().trim().min(2).max(200).optional(),
  instructions: z.string().trim().max(5000).nullable().optional(),
  attachments: z.array(attachmentMetaSchema).nullable().optional(),
  dueAt: isoTimestampSchema.optional(),
  maxMarks: z.number().int().min(1).max(1000).nullable().optional(),
  allowLateSubmission: z.boolean().optional(),
  publishAt: isoTimestampSchema.nullable().optional(),
  status: z.enum(['draft', 'published', 'closed']).optional(),
});

export const publishAssignmentSchema = z
  .object({
    publishAt: isoTimestampSchema.optional(),
  })
  .optional();

// ---------------------------------------------------------------------------
// 3. Student Submissions
// ---------------------------------------------------------------------------
export const listSubmissionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['submitted', 'reviewed', 'returned', 'late']).optional(),
});

export const createSubmissionSchema = z
  .object({
    answerText: z.string().trim().max(10000).optional(),
    fileUrl: z.string().url().max(1000).optional(),
    storageKey: z.string().trim().max(255).optional(),
    mimeType: z.string().trim().max(120).optional(),
    fileSizeBytes: z.number().int().min(0).max(500_000_000).optional(),
  })
  .refine(
    (data) => Boolean(data.answerText || data.fileUrl || data.storageKey),
    'Provide answerText or file metadata (fileUrl / storageKey)',
  );

export const returnSubmissionSchema = z.object({
  feedback: z.string().trim().min(2).max(2000),
});

export const gradeSubmissionSchema = z.object({
  score: z.number().int().min(0).nullable().optional(),
  feedback: z.string().trim().max(2000).optional(),
});

// ---------------------------------------------------------------------------
// 4. Doubt Management
// ---------------------------------------------------------------------------
export const listDoubtsQuerySchema = paginationQuerySchema.extend({
  batchId: positiveIntIdSchema.optional(),
  subjectId: positiveIntIdSchema.optional(),
  studentId: positiveIntIdSchema.optional(),
  status: z.enum(['open', 'resolved', 'reopened']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createDoubtSchema = z.object({
  batchSubjectId: positiveIntIdSchema,
  chapterId: positiveIntIdSchema.optional(),
  topicId: positiveIntIdSchema.optional(),
  question: z.string().trim().min(5).max(5000),
  fileUrl: z.string().url().max(1000).optional(),
  storageKey: z.string().trim().max(255).optional(),
  mimeType: z.string().trim().max(120).optional(),
  fileSizeBytes: z.number().int().min(0).max(500_000_000).optional(),
});

export const createDoubtReplySchema = z.object({
  reply: z.string().trim().min(1).max(5000),
  fileUrl: z.string().url().max(1000).optional(),
  storageKey: z.string().trim().max(255).optional(),
  mimeType: z.string().trim().max(120).optional(),
  fileSizeBytes: z.number().int().min(0).max(500_000_000).optional(),
});

// ---------------------------------------------------------------------------
// 5. Syllabus & Learning Plan
// ---------------------------------------------------------------------------
export const syllabusQuerySchema = z.object({
  subjectId: positiveIntIdSchema,
});

export const syllabusSummaryQuerySchema = z.object({
  subjectId: positiveIntIdSchema.optional(),
});

export const createChapterSchema = z.object({
  subjectId: positiveIntIdSchema,
  name: z.string().trim().min(2).max(200),
  sequence: z.number().int().min(1),
  description: z.string().trim().max(2000).optional(),
  plannedCompletionDate: dateStringSchema.optional(),
});

export const updateChapterSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  sequence: z.number().int().min(1).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  plannedCompletionDate: dateStringSchema.nullable().optional(),
});

export const createTopicSchema = z.object({
  chapterId: positiveIntIdSchema,
  name: z.string().trim().min(2).max(200),
  sequence: z.number().int().min(1),
  learningObjective: z.string().trim().max(2000).optional(),
  plannedCompletionDate: dateStringSchema.optional(),
});

export const updateTopicSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  sequence: z.number().int().min(1).optional(),
  learningObjective: z.string().trim().max(2000).nullable().optional(),
  plannedCompletionDate: dateStringSchema.nullable().optional(),
  status: z.enum(['pending', 'in_progress', 'taught']).optional(),
});
